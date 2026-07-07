import { extractText as extractPdfText } from "unpdf"
import mammoth from "mammoth"
import { execFile } from "child_process"
import { join } from "path"
import { writeFileSync, rmSync, mkdtempSync } from "fs"
import { tmpdir } from "os"
import { logInfo, logError } from "./logger"

const OCR_TEXT_THRESHOLD = 100

/** Result of text extraction from an uploaded file. */
export interface ExtractionResult {
  text: string
}

interface OcrResult {
  text: string
  pages: number
  error?: string
}

async function extractTextViaOcr(pdfBytes: Uint8Array): Promise<string> {
  logInfo("[extract-text]", "Attempting OCR fallback for image-based PDF")

  // Write PDF to temp file for child process (avoids Next.js bundling issues with pdfjs-dist)
  const tmpDir = mkdtempSync(join(tmpdir(), "pro-boost-"))
  const tmpPdf = join(tmpDir, "input.pdf")

  try {
    const pdfBuffer = Buffer.from(pdfBytes)
    logInfo("[extract-text]", "Writing temp PDF for OCR", { size: pdfBuffer.length })
    writeFileSync(tmpPdf, pdfBuffer)

    const workerScript = join(process.cwd(), "lib", "ocr-worker.mjs")

    const result = await new Promise<OcrResult>((resolve, reject) => {
      execFile(
        process.execPath,
        [workerScript, tmpPdf],
        { timeout: 90000, maxBuffer: 10 * 1024 * 1024 },
        (error, stdout, stderr) => {
          if (error) {
            reject(error)
            return
          }
          if (stderr) {
            // Worker writes errors to stderr as JSON
            try {
              const errResult = JSON.parse(stderr)
              reject(new Error(errResult.error || "OCR worker failed"))
              return
            } catch {
              // Non-JSON stderr is just noise
            }
          }
          try {
            resolve(JSON.parse(stdout))
          } catch (parseError) {
            reject(new Error("Failed to parse OCR output"))
          }
        }
      )
    })

    logInfo("[extract-text]", `OCR extracted ${result.text.length} characters from ${result.pages} pages`)
    return result.text
  } finally {
    try { rmSync(tmpDir, { recursive: true }) } catch { /* ignore */ }
  }
}

/** Hard upload cap. Checked before arrayBuffer() to bound memory + parsing cost. */
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024 // 10 MB

/** Detect actual file type from magic bytes (filename is client-supplied and untrusted). */
function detectMagicType(bytes: Uint8Array): "pdf" | "docx" | "unknown" {
  // PDF signature: %PDF
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return "pdf"
  // DOCX is an OOXML ZIP archive: PK\x03\x04
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return "docx"
  return "unknown"
}

export async function extractTextFromFile(file: File): Promise<ExtractionResult> {
  // Bound upload size BEFORE reading into memory.
  if (file.size > MAX_UPLOAD_BYTES) {
    logError("[extract-text]", "Upload rejected — too large", { size: file.size })
    throw new Error(`File too large. Maximum size is ${MAX_UPLOAD_BYTES / 1024 / 1024}MB.`)
  }

  const fileName = file.name.toLowerCase()
  const extType = fileName.endsWith(".pdf") ? "pdf" : fileName.endsWith(".docx") ? "docx" : "unknown"

  const arrayBuffer = await file.arrayBuffer()
  const headBytes = new Uint8Array(arrayBuffer.slice(0, 8))

  // Trust content (magic bytes), not the client-supplied filename. A payload renamed to
  // *.pdf would otherwise be fed straight into unpdf/mammoth/tesseract parsers.
  const magicType = detectMagicType(headBytes)
  const fileType = magicType !== "unknown" ? magicType : extType

  if (fileType === "unknown" || (extType !== "unknown" && magicType !== "unknown" && extType !== magicType)) {
    logError("[extract-text]", "Upload rejected — invalid/mismatched file signature", {
      fileName,
      extType,
      magicType,
    })
    throw new Error(`Unsupported or corrupted file type: ${fileName}`)
  }

  logInfo("[extract-text]", "Extracting text from file", { fileName, fileType })

  if (fileName.endsWith(".pdf")) {
    const uint8 = new Uint8Array(arrayBuffer)
    // Copy bytes before unpdf — it may detach the underlying ArrayBuffer (used by OCR fallback)
    const pdfCopy = new Uint8Array(uint8)
    const result = await extractPdfText(uint8)
    const text = Array.isArray(result.text) ? result.text.join("\n\n") : result.text
    let trimmedText = text.trim()
    logInfo("[extract-text]", "Text extracted", { fileType: "pdf", length: trimmedText.length })

    if (trimmedText.length < OCR_TEXT_THRESHOLD) {
      logInfo("[extract-text]", "PDF text below threshold, falling back to OCR", {
        extractedLength: trimmedText.length,
        threshold: OCR_TEXT_THRESHOLD,
      })
      try {
        const ocrText = await extractTextViaOcr(pdfCopy)
        if (ocrText.length > trimmedText.length) {
          trimmedText = ocrText
        }
      } catch (ocrError) {
        logError("[extract-text]", "OCR fallback failed", ocrError)
      }
    }

    return { text: trimmedText }
  }

  if (fileName.endsWith(".docx")) {
    const buffer = Buffer.from(arrayBuffer)
    const result = await mammoth.extractRawText({ buffer })
    logInfo("[extract-text]", "Text extracted", { fileType: "docx", length: result.value.trim().length })
    return { text: result.value.trim() }
  }

  logError("[extract-text]", "Unsupported file type", { fileName })
  throw new Error(`Unsupported file type: ${fileName}`)
}
