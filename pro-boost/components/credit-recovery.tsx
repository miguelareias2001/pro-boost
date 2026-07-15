"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Mail, Loader2, CheckCircle, ArrowRight, Receipt, RotateCcw, KeyRound } from "lucide-react"

interface RecoveryResult {
	balance: { total: number; used: number; remaining: number }
	/** True if the token was recovered from a stuck "claiming:" state */
	recovered?: boolean
	/** Email-only recovery: number of other purchases found (informational) */
	additionalPurchases?: number
}

export function CreditRecovery() {
	const [email, setEmail] = useState("")
	const [paymentIntentId, setPaymentIntentId] = useState("")
	const [noPaymentId, setNoPaymentId] = useState(false)
	const [otpStage, setOtpStage] = useState<"idle" | "sent">("idle")
	const [otp, setOtp] = useState("")
	const [loading, setLoading] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [info, setInfo] = useState<string | null>(null)
	const [result, setResult] = useState<RecoveryResult | null>(null)
	const router = useRouter()

	const resetOtp = () => {
		setOtpStage("idle")
		setOtp("")
		setInfo(null)
	}

	const otpSentInfo = (devCode?: string, isNew = false) =>
		devCode
			? `DEV only — your code is ${devCode}`
			: `We sent a ${isNew ? "new " : ""}6-digit code to ${email.trim()}.`

	const onEmailChange = (value: string) => {
		setEmail(value)
		// The OTP is bound to the email at send time — changing it invalidates any sent code.
		resetOtp()
	}

	const handleRecover = async (e: React.FormEvent) => {
		e.preventDefault()
		if (!email.trim()) return
		if (!noPaymentId && !paymentIntentId.trim()) return
		if (noPaymentId && otpStage === "sent" && otp.trim().length !== 6) return

		setLoading(true)
		setError(null)

		try {
			let payload: {
				email: string
				paymentIntentId?: string
				action?: "send_code" | "verify"
				otp?: string
			}
			if (!noPaymentId) {
				payload = { email: email.trim(), paymentIntentId: paymentIntentId.trim() }
			} else if (otpStage === "idle") {
				payload = { email: email.trim(), action: "send_code" }
			} else {
				payload = { email: email.trim(), action: "verify", otp: otp.trim() }
			}

			const res = await fetch("/api/credits/recover", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			})

			const data = await res.json()

			// otpRequired arrives on both the send response (200) and the missing-action
			// 400 — handled identically: advance to the code-entry stage.
			if (data.otpRequired) {
				setOtpStage("sent")
				setInfo(otpSentInfo(data.devCode))
				return
			}
			if (!res.ok) {
				setError(data.error || "Recovery failed. Please try again.")
				return
			}

			// Token is stored as HttpOnly cookie by the server — no client-side storage needed
			setResult({
				balance: data.balance,
				recovered: data.recovered,
				additionalPurchases: data.additionalPurchases,
			})
		} catch {
			setError("Network error. Please check your connection and try again.")
		} finally {
			setLoading(false)
		}
	}

	const resendCode = async () => {
		if (!email.trim()) return
		setInfo(null)
		setError(null)
		setLoading(true)
		try {
			const res = await fetch("/api/credits/recover", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ email: email.trim(), action: "send_code" }),
			})
			const data = await res.json()
			if (!res.ok && !data.otpRequired) {
				setError(data.error || "Could not resend the code.")
				return
			}
			setInfo(otpSentInfo(data.devCode, true))
		} catch {
			setError("Network error. Please try again.")
		} finally {
			setLoading(false)
		}
	}

	if (result) {
		return (
			<Card className="border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-900/10">
				<CardContent className="pt-6 space-y-4">
					<div className="flex items-center gap-2 text-green-700 dark:text-green-300">
						<CheckCircle className="h-5 w-5" />
						<span className="font-semibold">Credits Recovered!</span>
						{result.recovered && (
							<span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
								<RotateCcw className="h-3 w-3" />
								Recovered from pending state
							</span>
						)}
					</div>
					<div className="text-sm space-y-1">
						<p>Total credits: <span className="font-medium">{result.balance.total}</span></p>
						<p>Already used: <span className="font-medium">{result.balance.used}</span></p>
						<p className="text-green-700 dark:text-green-300 font-medium">
							Available: {result.balance.remaining} credit{result.balance.remaining !== 1 ? "s" : ""}
						</p>
						{!!result.additionalPurchases && result.additionalPurchases > 0 && (
							<p className="text-xs text-muted-foreground pt-1">
								We found {result.additionalPurchases} other purchase{result.additionalPurchases !== 1 ? "s" : ""} on this email.
								To recover those too, repeat with each Payment ID, or contact support.
							</p>
						)}
					</div>
					<Button
						onClick={() => router.push("/evaluate")}
						className="w-full"
					>
						Start Evaluating
						<ArrowRight className="h-4 w-4 ml-2" />
					</Button>
				</CardContent>
			</Card>
		)
	}

	const otpActive = noPaymentId && otpStage === "sent"
	const buttonLabel = loading
		? "Recovering..."
		: !noPaymentId
			? "Recover My Credits"
			: otpActive
				? "Verify & Recover"
				: "Send Recovery Code"
	const buttonDisabled =
		loading ||
		!email.trim() ||
		(!noPaymentId && !paymentIntentId.trim()) ||
		(otpActive && otp.trim().length !== 6)

	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-lg flex items-center gap-2">
					<Mail className="h-5 w-5" />
					Recover Credits
				</CardTitle>
				<CardDescription>
					Enter your email to recover your credits. Add your Payment ID for a faster, more precise match.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form onSubmit={handleRecover} className="space-y-3">
					<div className="space-y-2">
						<Label htmlFor="recovery-email">Email</Label>
						<Input
							id="recovery-email"
							type="email"
							placeholder="your@email.com"
							value={email}
							onChange={(e) => onEmailChange(e.target.value)}
							required
							disabled={loading}
						/>
					</div>

					{!noPaymentId && (
						<div className="space-y-2">
							<Label htmlFor="recovery-pi-id" className="flex items-center gap-1.5">
								<Receipt className="h-3.5 w-3.5" />
								Payment ID
							</Label>
							<Input
								id="recovery-pi-id"
								type="text"
								placeholder="pi_xxxxxxxxxxxxx"
								value={paymentIntentId}
								onChange={(e) => setPaymentIntentId(e.target.value)}
								disabled={loading}
							/>
							<p className="text-xs text-gray-500">
								Found in your Stripe receipt email (starts with &quot;pi_&quot;)
							</p>
						</div>
					)}

					<label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
						<input
							type="checkbox"
							checked={noPaymentId}
							onChange={(e) => {
								setNoPaymentId(e.target.checked)
								resetOtp()
								setError(null)
							}}
							className="h-3.5 w-3.5 rounded border-input accent-primary"
							disabled={loading}
						/>
						I don&apos;t have my Payment ID — search by email only
					</label>

					{otpActive && (
						<div className="space-y-2">
							<Label htmlFor="recovery-otp" className="flex items-center gap-1.5">
								<KeyRound className="h-3.5 w-3.5" />
								Verification Code
							</Label>
							<Input
								id="recovery-otp"
								type="text"
								inputMode="numeric"
								autoComplete="one-time-code"
								pattern="\d{6}"
								maxLength={6}
								placeholder="123456"
								value={otp}
								onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
								disabled={loading}
								autoFocus
							/>
							<div className="flex justify-between items-center">
								<p className="text-xs text-gray-500">6-digit code, expires in 10 minutes</p>
								<button
									type="button"
									onClick={resendCode}
									disabled={loading}
									className="text-xs text-primary hover:underline disabled:opacity-50"
								>
									Resend code
								</button>
							</div>
						</div>
					)}

					<Button type="submit" className="w-full" disabled={buttonDisabled}>
						{loading ? (
							<>
								<Loader2 className="h-4 w-4 animate-spin mr-2" />
								{buttonLabel}
							</>
						) : (
							buttonLabel
						)}
					</Button>

					{info && !error && (
						<Alert>
							<AlertDescription>{info}</AlertDescription>
						</Alert>
					)}
					{error && (
						<Alert variant="destructive">
							<AlertDescription>{error}</AlertDescription>
						</Alert>
					)}
				</form>
			</CardContent>
		</Card>
	)
}
