import { type NextRequest, NextResponse } from "next/server"
import { validateCsrfRequest } from "@/lib/csrf-middleware"
import { handleApiError } from "@/lib/errors"
import chromium from "@sparticuz/chromium"
import { logWarn } from "@/lib/logger"
import sanitizeHtml from "sanitize-html"
import { SANITIZE_CONFIG } from "@/lib/sanitize-config"
import { verifyCreditToken } from "@/lib/credits"
import { clearCreditCookie } from "@/lib/credit-cookie"
import { extractCreditToken, checkRateLimit, RATE_LIMITS } from "@/lib/request-utils"

export const runtime = "nodejs"
export const maxDuration = 120

interface GeneratePdfRequest {
	htmlContent: string
}

async function getPdfBuffer(htmlContent: string): Promise<Uint8Array> {
	const puppeteer = (await import("puppeteer-core")).default

	// @sparticuz/chromium only ships a Linux x64 binary (Lambda/serverless).
	// On macOS/Windows hosts it spawn-fails (ENOEXEC, "spawn Unknown system error -8"),
	// so we route those platforms to a host-installed Chrome instead.
	const useHostChrome = !!process.env.CHROME_PATH || process.platform !== "linux"

	// A4 at 96 DPI: 210mm = 793.7px, 297mm = 1122.5px
	// Use deviceScaleFactor: 2 for crisp text (~192 DPI effective)
	const A4_VIEWPORT = {
		width: 794,
		height: 1123,
		deviceScaleFactor: 2,
		isMobile: false,
		hasTouch: false,
		isLandscape: false,
	}

	const macDefault = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
	const winDefault = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
	const executablePath = useHostChrome
		? process.env.CHROME_PATH
			|| (process.platform === "win32" ? winDefault : macDefault)
		: await chromium.executablePath()

	const browser = await puppeteer.launch({
		args: useHostChrome
			? ["--hide-scrollbars", "--disable-web-security"]
			: [...chromium.args, "--hide-scrollbars", "--disable-web-security"],
		defaultViewport: A4_VIEWPORT,
		executablePath,
		headless: useHostChrome ? true : "shell",
	})

	try {
		const page = await browser.newPage()

		// Strip orphan "Resume - <style> Style" / "Resume" / "CV" headings that the
		// model may leak into the body. The browser-tab title comes from <head>.
		const cleanedHtml = sanitizeHtml(
			htmlContent.replace(
				/<(h[1-6]|p|div)\b[^>]*>\s*(?:resume(?:\s*[-–—]\s*[a-z]+\s*style)?|cv)\s*<\/\1>/gi,
				"",
			),
			SANITIZE_CONFIG,
		)

		await page.setContent(cleanedHtml, { waitUntil: "networkidle0" })

		const A4_HEIGHT_PX = 1123
		const contentHeight = await page.evaluate(() => document.documentElement.scrollHeight)

		if (contentHeight > A4_HEIGHT_PX) {
			const scaleFactor = A4_HEIGHT_PX / contentHeight
			await page.addStyleTag({
				content: `
          html {
            height: ${A4_HEIGHT_PX}px !important;
            overflow: hidden !important;
          }
          body {
            transform: scale(${scaleFactor}) !important;
            transform-origin: top left !important;
            width: 794px !important;
            min-height: ${A4_HEIGHT_PX}px !important;
          }
        `,
			})
			logWarn("[generate-pdf]", `Content height ${contentHeight}px exceeds A4, scaling to ${(scaleFactor * 100).toFixed(1)}%`)
		} else {
			// FILL the page when content is shorter — flex-stretch the root container so
			// a sparse resume doesn't render with a blank lower half.
			await page.addStyleTag({
				content: `
          html, body {
            height: ${A4_HEIGHT_PX}px !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          body {
            display: flex !important;
            flex-direction: column !important;
          }
          body > * {
            flex: 1 0 auto !important;
            min-height: 100% !important;
            box-sizing: border-box !important;
          }
        `,
			})
		}

		// Inject print-specific CSS for proper A4 page handling
		await page.addStyleTag({
			content: `
        @page {
          size: A4 portrait;
          margin: 0;
        }
        @media print {
          html, body {
            height: auto !important;
            overflow: hidden !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `,
		})

		const pdfBuffer = await page.pdf({
			format: "A4",
			printBackground: true,
			preferCSSPageSize: true,
			margin: { top: "0", right: "0", bottom: "0", left: "0" },
			displayHeaderFooter: false,
		})

		return pdfBuffer
	} finally {
		await browser.close()
	}
}

export async function POST(req: NextRequest): Promise<NextResponse> {
	try {
		const csrfResult = validateCsrfRequest(req)
		if (!csrfResult.valid) {
			return NextResponse.json({ error: csrfResult.error }, { status: 403 })
		}

		// This endpoint is unmetered (no credit consumed per call — same as generation),
		// so it still requires a valid credit session and its own rate limit. Without this
		// it was a fully open Puppeteer-as-a-service endpoint: free cost-drain / DoS, and an
		// SSRF vector via <img src> in attacker-supplied htmlContent.
		const creditToken = extractCreditToken(req)
		if (!creditToken) {
			logWarn("[generate-pdf]", "No credit token provided")
			const response = NextResponse.json({ error: "Credit token required." }, { status: 401 })
			clearCreditCookie(req, response)
			return response
		}
		let creditPayload
		try {
			creditPayload = await verifyCreditToken(creditToken)
		} catch {
			logWarn("[generate-pdf]", "Invalid or expired credit token")
			const response = NextResponse.json({ error: "Invalid or expired credit token." }, { status: 401 })
			clearCreditCookie(req, response)
			return response
		}
		if (creditPayload.creditsUsed === 0) {
			logWarn("[generate-pdf]", "No credits used — evaluation not done", { purchaseId: creditPayload.purchaseId })
			return NextResponse.json(
				{ error: "No evaluation found. Please evaluate a resume first." },
				{ status: 403 },
			)
		}

		const rateLimitResponse = await checkRateLimit(
			`pdf:${creditPayload.purchaseId}`,
			RATE_LIMITS.pdf.max,
			RATE_LIMITS.pdf.windowMs,
			"Too many PDF generation requests.",
		)
		if (rateLimitResponse) {
			logWarn("[generate-pdf]", "Rate limited", { purchaseId: creditPayload.purchaseId })
			return rateLimitResponse
		}

		const body = await req.json() as GeneratePdfRequest

		if (!body.htmlContent || typeof body.htmlContent !== "string" || body.htmlContent.trim().length === 0) {
			return NextResponse.json(
				{ error: "htmlContent is required and must be a non-empty string." },
				{ status: 400 },
			)
		}

		const pdfBuffer = await getPdfBuffer(body.htmlContent)

		if (pdfBuffer.length < 1_000) {
			logWarn("[generate-pdf]", `Generated PDF is suspiciously small: ${pdfBuffer.length} bytes`)
		}

		return new NextResponse(
			pdfBuffer as unknown as BodyInit,
			{
				headers: {
					"Content-Type": "application/pdf",
					"Content-Disposition": 'attachment; filename="resume.pdf"',
				},
			},
		)
	} catch (error) {
		return handleApiError(error, "PDF generation")
	}
}
