"use client"

import { useState, useEffect, useCallback, useMemo, useRef, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { StepIndicator } from "@/components/ui/step-indicator"
import { loadStripe } from "@stripe/stripe-js"
import { Elements, CardElement, useStripe, useElements } from "@stripe/react-stripe-js"
import { CREDIT_PACKS, formatPrice, getPerCreditPrice, VAT_STATUS_TEXT, type PackId } from "@/lib/pricing"
import { validateEmail } from "@/lib/validate-email"
import { TermsAcceptance } from "@/components/checkout/terms-acceptance"
import { PreContractualInfo } from "@/components/checkout/pre-contractual-info"
import { CHECKOUT, AGE } from "@/lib/legal-constants"
import {
	ArrowLeft,
	Shield,
	CheckCircle2,
	Loader2,
	Check,
	X,
	CreditCard,
	ArrowRight,
	Zap,
	FileText,
	Download,
} from "lucide-react"
import { toast } from "sonner"
import { useTheme } from "next-themes"

/* -------------------------------------------------------------------------- */
/*  Turnstile hook — explicit render into #turnstile-container                 */
/* -------------------------------------------------------------------------- */

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

function useTurnstile(): { getToken: () => Promise<string | null> } {
	// The script is loaded with render=explicit, so the widget only appears if we
	// call turnstile.render() ourselves — the .cf-turnstile markup is never scanned.
	const widgetIdRef = useRef<string | null>(null)

	useEffect(() => {
		if (!TURNSTILE_SITE_KEY) return

		let cancelled = false

		const renderWidget = () => {
			if (cancelled || widgetIdRef.current !== null) return
			const el = document.getElementById("turnstile-container")
			const api = (window as any).turnstile
			if (!el || !api) return
			widgetIdRef.current = api.render(el, {
				sitekey: TURNSTILE_SITE_KEY,
				theme: "auto",
			})
		}

		const existing = document.querySelector<HTMLScriptElement>('script[src*="turnstile"]')
		if (existing) {
			if ((window as any).turnstile) renderWidget()
			else existing.addEventListener("load", renderWidget)
		} else {
			const script = document.createElement("script")
			script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
			script.async = true
			script.defer = true
			script.onload = renderWidget
			document.head.appendChild(script)
		}

		return () => {
			cancelled = true
			const api = (window as any).turnstile
			if (api && widgetIdRef.current !== null) {
				api.remove(widgetIdRef.current)
				widgetIdRef.current = null
			}
		}
	}, [])

	const getToken = async (): Promise<string | null> => {
		const api = typeof window !== "undefined" ? (window as any).turnstile : null
		if (!api || widgetIdRef.current === null) return null
		try {
			return (api.getResponse(widgetIdRef.current) as string) || null
		} catch {
			return null
		}
	}

	return { getToken }
}

/* -------------------------------------------------------------------------- */
/*  Stripe lazy-load (unchanged)                                              */
/* -------------------------------------------------------------------------- */

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!)

/* -------------------------------------------------------------------------- */
/*  Progress-bar phases during payment                                         */
/* -------------------------------------------------------------------------- */

const PAYMENT_PHASES = [
	{ label: "Processing payment...", duration: 1500 },
	{ label: "Confirming with bank...", duration: 2000 },
	{ label: "Securing transaction...", duration: 1500 },
] as const

function usePaymentProgress(active: boolean) {
	const [phase, setPhase] = useState(0)
	const [progress, setProgress] = useState(0)

	useEffect(() => {
		if (!active) {
			setPhase(0)
			setProgress(0)
			return
		}

		let elapsed = 0
		const totalDuration = PAYMENT_PHASES.reduce((s, p) => s + p.duration, 0)
		const interval = setInterval(() => {
			elapsed += 100
			setProgress(Math.min((elapsed / totalDuration) * 100, 95))

			let cumulative = 0
			for (let i = 0; i < PAYMENT_PHASES.length; i++) {
				cumulative += PAYMENT_PHASES[i].duration
				if (elapsed < cumulative) {
					setPhase(i)
					break
				}
			}
		}, 100)

		return () => clearInterval(interval)
	}, [active])

	return { phase, progress }
}

/* -------------------------------------------------------------------------- */
/*  Step configuration                                                        */
/* -------------------------------------------------------------------------- */

const STEPS = [
	{ label: "Details" },
	{ label: "Payment" },
	{ label: "Confirmation" },
]

/* -------------------------------------------------------------------------- */
/*  Card Payment Form (logic unchanged, UI upgraded)                          */
/* -------------------------------------------------------------------------- */

function CardPaymentForm(props: {
	packId: PackId
	customerName: string
	customerEmail: string
	onPaymentSuccess: () => void
}) {
	const stripe = useStripe()
	const elements = useElements()
	const [loading, setLoading] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const { getToken: getTurnstileToken } = useTurnstile()
	const [csrfToken, setCsrfToken] = useState<string | null>(null)
	const [csrfLoading, setCsrfLoading] = useState(true)
	const { resolvedTheme } = useTheme()
	const isDark = resolvedTheme === "dark"
	const cardStyle = useMemo(() => ({
		base: {
			fontSize: "16px",
			fontFamily: "system-ui, sans-serif",
			color: isDark ? "#f7f9fb" : "#030c1b",
			"::placeholder": { color: isDark ? "#7d8ea6" : "#6e7b8d" },
		},
		invalid: { color: isDark ? "#802e2e" : "#e63c3c" },
	}), [isDark])
	const { phase, progress } = usePaymentProgress(loading)

	// Fetch CSRF token on mount
	useEffect(() => {
		setCsrfLoading(true)
		fetch("/api/csrf-token")
			.then((res) => res.json())
			.then((data) => { setCsrfToken(data.token); setCsrfLoading(false) })
			.catch(() => { setCsrfLoading(false) })
	}, [])

	const handleFormSubmit = async (event: React.FormEvent) => {
		event.preventDefault()
		if (!stripe || !elements) return

		setLoading(true)
		setError(null)

		if (!csrfToken) {
			setError("Security token not ready. Please refresh the page and try again.")
			setLoading(false)
			return
		}

		try {
			const turnstileToken = await getTurnstileToken()

			const response = await fetch("/api/create-payment-intent", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					...(turnstileToken && { "x-turnstile-token": turnstileToken }),
					"x-csrf-token": csrfToken,
				},
				body: JSON.stringify({
					packId: props.packId,
					email: props.customerEmail,
					fullName: props.customerName,
				}),
			})

			const data = await response.json()

			if (!response.ok || !data.clientSecret) {
				const msg = data.error || "Failed to initialize payment."
				setError(msg)
				toast.error("Payment failed", { description: msg })
				setLoading(false)
				return
			}

			const cardElement = elements.getElement(CardElement)
			if (!cardElement) {
				const msg = "Card element not found. Please refresh the page."
				setError(msg)
				toast.error("Payment failed", { description: msg })
				setLoading(false)
				return
			}

			const paymentResult = await stripe.confirmCardPayment(data.clientSecret, {
				payment_method: {
					card: cardElement,
					billing_details: {
						name: props.customerName,
						email: props.customerEmail,
					},
				},
			})

			if (paymentResult.error) {
				// Map common decline codes to clearer, actionable copy. Stripe's
				// default message is acceptable but generic; the decline_code lets
				// us tell the user *what to do* (try another card, contact bank).
				const declineCode = paymentResult.error.decline_code
				const DECLINE_HINTS: Record<string, string> = {
					insufficient_funds: "Your card was declined for insufficient funds. Please try another card.",
					generic_decline: "Your card was declined. Please try a different card or contact your bank.",
					card_declined: "Your card was declined. Please try a different card or contact your bank.",
					expired_card: "Your card has expired. Please use a different card.",
					incorrect_cvc: "The security code (CVC) is incorrect. Please check and try again.",
					processing_error: "An error occurred while processing your card. Please try again.",
					authentication_required: "Your bank requires additional authentication. Please complete the 3-D Secure prompt and try again.",
					do_not_honor: "Your bank declined the payment. Please contact your bank or try another card.",
					transaction_not_allowed: "This transaction isn't allowed on your card. Please try another card.",
				}
				const msg = (declineCode && DECLINE_HINTS[declineCode])
					|| paymentResult.error.message
					|| "Payment failed. Please try a different card."
				setError(msg)
				toast.error("Payment failed", { description: msg })
				setLoading(false)
				return
			}

			// Handle non-succeeded statuses explicitly so the customer is never
			// left on a stuck "Processing…" spinner with no feedback.
			const piStatus = paymentResult.paymentIntent?.status
			if (piStatus && piStatus !== "succeeded") {
				const STATUS_MESSAGES: Record<string, string> = {
					requires_payment_method: "Your payment didn't go through. Please check your card details or try another card.",
					requires_action: "Additional authentication is required. Please complete the verification prompt and try again.",
					processing: "Your payment is still processing. Please wait a moment and check your credit balance before trying again.",
					canceled: "The payment was canceled. Please try again when you're ready.",
				}
				const msg = STATUS_MESSAGES[piStatus]
					|| `Payment status: ${piStatus}. If your credits don't appear shortly, use the recovery feature with your Payment ID: ${paymentResult.paymentIntent?.id ?? "unknown"}`
				setError(msg)
				toast.error("Payment incomplete", { description: msg })
				setLoading(false)
				return
			}

			if (paymentResult.paymentIntent?.status === "succeeded") {
				try {
					const confirmResponse = await fetch("/api/credits/confirm", {
						method: "POST",
						headers: {
							"Content-Type": "application/json",
							"x-csrf-token": csrfToken,
						},
						body: JSON.stringify({
							paymentIntentId: paymentResult.paymentIntent.id,
							clientSecret: data.clientSecret,
						}),
					})

					const confirmData = await confirmResponse.json()

					if (confirmResponse.ok) {
						toast.success("Payment successful!", { description: "Your credits have been added." })
						props.onPaymentSuccess()
					} else {
						const msg =
							`Payment succeeded, but credit activation failed: ${confirmData.error || "Unknown error"}. ` +
							"Please use the credit recovery feature with your Payment ID: " +
							paymentResult.paymentIntent.id
						setError(msg)
						toast.error("Payment failed", { description: "Credit activation failed. Please use the recovery feature." })
					}
				} catch {
					const msg =
						"Payment succeeded, but we couldn't activate your credits due to a network error. " +
						"Please use the credit recovery feature with your Payment ID: " +
						paymentResult.paymentIntent.id
					setError(msg)
					toast.error("Payment failed", { description: "Network error during credit activation." })
				}
			}
		} catch {
			const msg = "An unexpected error occurred. Please try again."
			setError(msg)
			toast.error("Payment failed", { description: msg })
		} finally {
			setLoading(false)
		}
	}

	return (
		<form onSubmit={handleFormSubmit} className="space-y-5">
			{/* Stripe card element — premium styling */}
			<div className="rounded-lg border border-border bg-background p-3 focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all">
				<CardElement
					options={{
						hidePostalCode: true,
						style: cardStyle,
					}}
				/>
			</div>

			{/* Error display */}
			{error && (
				<div className="rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
					{error}
				</div>
			)}

			{/* Cloudflare Turnstile — widget rendered explicitly by useTurnstile() */}
			{TURNSTILE_SITE_KEY && <div id="turnstile-container" />}

			{/* Pay button */}
			<Button
				type="submit"
				className="w-full h-12 text-base font-semibold"
				size="lg"
				disabled={loading || csrfLoading || !stripe || !elements}
			>
				{loading ? (
					<>
						<Loader2 className="h-4 w-4 animate-spin mr-2" />
						Processing...
					</>
				) : (
					<>
						<CreditCard className="h-4 w-4 mr-2" />
						Pay {formatPrice(CREDIT_PACKS[props.packId].price)}
					</>
				)}
			</Button>

			{/* Progress bar during payment */}
			{loading && (
				<div className="space-y-2 animate-fadeIn">
					<div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
						<div
							className="h-full rounded-full bg-primary transition-all duration-300 ease-out"
							style={{ width: `${progress}%` }}
						/>
					</div>
					<p className="text-xs text-muted-foreground text-center">
						{PAYMENT_PHASES[phase]?.label ?? "Processing..."}
					</p>
				</div>
			)}

			{/* Security badge */}
			<div className="flex items-center gap-2 text-xs text-muted-foreground justify-center pt-1">
				<Shield className="h-3 w-3" />
				<span>Secure payment powered by Stripe</span>
			</div>
		</form>
	)
}

/* -------------------------------------------------------------------------- */
/*  Email validation indicator                                                */
/* -------------------------------------------------------------------------- */

function EmailValidationIndicator({ email }: { email: string }) {
	if (!email) return null

	const result = validateEmail(email)

	return (
		<div className="absolute right-3 top-1/2 -translate-y-1/2">
			{result.valid ? (
				<Check className="h-4 w-4 text-emerald-500" />
			) : (
				<X className="h-4 w-4 text-destructive" />
			)}
		</div>
	)
}

/* -------------------------------------------------------------------------- */
/*  Main checkout page content                                                */
/* -------------------------------------------------------------------------- */

function CheckoutPageContent() {
	const router = useRouter()
	const searchParams = useSearchParams()
	const packId = searchParams.get("pack") as PackId | null

	const [customerName, setCustomerName] = useState("")
	const [customerEmail, setCustomerEmail] = useState("")
	const [emailBlurred, setEmailBlurred] = useState(false)
	const [step, setStep] = useState<0 | 1 | 2>(0) // 0=details, 1=payment, 2=success
	const [paymentComplete, setPaymentComplete] = useState(false)
	const [ageConfirmed, setAgeConfirmed] = useState(false)
	const [termsAccepted, setTermsAccepted] = useState(false)

	const emailResult = validateEmail(customerEmail)
	const isNameValid = customerName.trim().length > 0
	const isEmailValid = emailResult.valid
	const formReady = isNameValid && isEmailValid && ageConfirmed && termsAccepted

	const handleContinueToPayment = useCallback(() => {
		if (formReady) setStep(1)
	}, [formReady])

	// Compute currentStep for the indicator
	const currentStep = paymentComplete ? 2 : step

	// Guard: invalid pack
	if (!packId || !Object.prototype.hasOwnProperty.call(CREDIT_PACKS, packId)) {
		return (
			<div className="min-h-[calc(100vh-4rem)] bg-background flex items-center justify-center">
				<Card className="max-w-md">
					<CardContent className="pt-6 text-center space-y-4">
						<p className="text-lg font-medium">Invalid or missing credit pack.</p>
						<Button onClick={() => router.push("/pricing")}>View Pricing</Button>
					</CardContent>
				</Card>
			</div>
		)
	}

	const pack = CREDIT_PACKS[packId]
	const perCredit = getPerCreditPrice(packId)

	// ---------- Success state ----------
	if (paymentComplete) {
		return (
			<div className="min-h-[calc(100vh-4rem)] bg-background">
				<div className="max-w-5xl mx-auto px-4 py-8 md:py-12">
					{/* Step indicator */}
					<StepIndicator steps={STEPS} currentStep={2} className="mb-10" />

					<div className="max-w-lg mx-auto">
						<div className="rounded-xl border bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-950/30 dark:to-green-950/30 p-8 text-center space-y-6 animate-scaleIn">
							<div className="flex justify-center">
								<CheckCircle2 className="h-16 w-16 text-emerald-500" />
							</div>
							<div className="space-y-2">
								<h2 className="text-2xl font-bold">Payment Successful!</h2>
								<p className="text-muted-foreground">
									You now have <span className="font-semibold text-foreground">{pack.credits}</span> resume credit{pack.credits !== 1 ? "s" : ""}.
								</p>
							</div>
							<Button
								onClick={() => router.push("/evaluate")}
								size="lg"
								className="h-12 text-base font-semibold"
							>
								<Zap className="h-4 w-4 mr-2" />
								Evaluate Your Resume
							</Button>
						</div>
					</div>
				</div>
			</div>
		)
	}

	// ---------- Main checkout ----------
	return (
		<div className="min-h-[calc(100vh-4rem)] bg-background">
			<div className="max-w-5xl mx-auto px-4 py-8 md:py-12">
				{/* Back button */}
				<Link href="/pricing">
					<Button variant="ghost" className="mb-6 -ml-4">
						<ArrowLeft className="mr-2 h-4 w-4" />
						Back to Pricing
					</Button>
				</Link>

				{/* Page heading */}
				<div className="mb-8">
					<h1 className="text-3xl font-bold tracking-tight">Complete Your Purchase</h1>
					<p className="text-muted-foreground mt-1">
						{pack.label} Pack — {pack.credits} credit{pack.credits !== 1 ? "s" : ""}
					</p>
				</div>

				{/* Step indicator */}
				<StepIndicator steps={STEPS} currentStep={currentStep} className="mb-10" />

				{/* 2-column layout */}
				<div className="grid lg:grid-cols-2 gap-8">
					{/* ---- Left column: Payment form ---- */}
					<div className="space-y-6">
						{/* Step 1: Details */}
						{step === 0 && (
							<div className="rounded-xl border bg-card p-6 space-y-5 animate-fadeIn">
								<div>
									<h2 className="text-lg font-semibold">Your Details</h2>
									<p className="text-sm text-muted-foreground mt-0.5">
										We&apos;ll use this for credit recovery and your receipt.
									</p>
								</div>

								<div className="space-y-4">
									<div className="space-y-2">
										<Label htmlFor="fullName">Full Name</Label>
										<Input
											id="fullName"
											placeholder="John Doe"
											value={customerName}
											onChange={(e) => setCustomerName(e.target.value)}
											className={customerName && !isNameValid ? "border-destructive focus-visible:ring-destructive/20" : customerName ? "border-emerald-500 focus-visible:ring-emerald-500/20" : ""}
											required
										/>
									</div>

									<div className="space-y-2">
										<Label htmlFor="email">Email Address</Label>
										<div className="relative">
											<Input
												id="email"
												type="email"
												placeholder="john@example.com"
												value={customerEmail}
												onChange={(e) => {
													setCustomerEmail(e.target.value)
												}}
												onBlur={() => setEmailBlurred(true)}
												className={`pr-10 ${emailBlurred && customerEmail && !isEmailValid ? "border-destructive focus-visible:ring-destructive/20" : emailBlurred && isEmailValid ? "border-emerald-500 focus-visible:ring-emerald-500/20" : ""}`}
												required
											/>
											{emailBlurred && <EmailValidationIndicator email={customerEmail} />}
										</div>
										{emailBlurred && customerEmail && !isEmailValid && (
											<p className="text-xs text-destructive">{emailResult.error}</p>
										)}
										{!emailBlurred && (
											<p className="text-xs text-muted-foreground">Used for credit recovery</p>
										)}
									</div>
								</div>

								<PreContractualInfo packId={packId as PackId} />

								<div className="flex items-start gap-3">
									<Checkbox
										id="age-confirm"
										checked={ageConfirmed}
										onCheckedChange={(v) => setAgeConfirmed(v === true)}
									/>
									<label htmlFor="age-confirm" className="text-sm text-muted-foreground leading-snug cursor-pointer">
										{CHECKOUT.ageLabel}
									</label>
								</div>

								<TermsAcceptance onAcceptanceChange={(v) => setTermsAccepted(v)} />

								<Button
									onClick={handleContinueToPayment}
									disabled={!formReady}
									className="w-full h-12 text-base font-semibold"
									size="lg"
								>
									Continue to Payment
									<ArrowRight className="h-4 w-4 ml-2" />
								</Button>
								{!formReady && (
									<p className="text-xs text-muted-foreground">
										To continue, please enter your name and a valid email and confirm you are at least{" "}
										{AGE.minimumAge} years old, the Terms and Privacy Policy, and the digital-content
										delivery consent.
									</p>
								)}
							</div>
						)}

						{/* Step 2: Payment */}
						{step === 1 && (
							<>
								{/* Collapsed details summary */}
								<button
									type="button"
									onClick={() => setStep(0)}
									className="w-full rounded-xl border bg-card p-4 text-left hover:bg-accent/50 transition-colors animate-fadeIn"
								>
									<div className="flex items-center justify-between">
										<div>
											<p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Details</p>
											<p className="text-sm font-medium mt-0.5">{customerName.trim()}</p>
											<p className="text-sm text-muted-foreground">{customerEmail.trim()}</p>
										</div>
										<span className="text-xs text-primary font-medium">Edit</span>
									</div>
								</button>

								{/* Payment form card */}
								<div className="rounded-xl border bg-card p-6 space-y-5 animate-fadeIn">
									<div>
										<h2 className="text-lg font-semibold">Payment</h2>
										<p className="text-sm text-muted-foreground mt-0.5">
											Enter your card details to complete the purchase.
										</p>
									</div>

									<Elements stripe={stripePromise}>
										<CardPaymentForm
											packId={packId}
											customerName={customerName.trim()}
											customerEmail={customerEmail.trim()}
											onPaymentSuccess={() => setPaymentComplete(true)}
										/>
									</Elements>
								</div>
							</>
						)}
					</div>

					{/* ---- Right column: Order summary ---- */}
					<div className="lg:sticky lg:top-24 self-start">
						<div className="rounded-xl border bg-card p-6 space-y-4">
							<h2 className="text-lg font-semibold">Order Summary</h2>

							{/* Pack info */}
							<div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
								<div>
									<span className="font-medium">{pack.label} Pack</span>
									<div className="text-sm text-muted-foreground">
										{pack.credits} credit{pack.credits !== 1 ? "s" : ""} included
									</div>
								</div>
								<span className="font-semibold text-lg">{formatPrice(pack.price)}</span>
							</div>

							<Separator />

							{/* Breakdown */}
							<div className="space-y-2 text-sm">
								<div className="flex justify-between">
									<span className="text-muted-foreground">Per credit</span>
									<span>{formatPrice(perCredit)}</span>
								</div>
								{pack.savingsPercent > 0 && (
									<div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
										<span>Savings</span>
										<span>{pack.savingsPercent}% off</span>
									</div>
								)}
							</div>

							<Separator />

							{/* Total */}
							<div className="flex justify-between items-center">
								<span className="text-lg font-bold">Total</span>
								<span className="text-2xl font-bold text-primary">{formatPrice(pack.price)}</span>
							</div>

							<Separator />

							{/* What's included */}
							<div className="space-y-2.5 text-sm text-muted-foreground">
								<p className="font-medium text-foreground">Each credit includes:</p>
								<div className="flex items-center gap-2.5">
									<FileText className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
									<span>AI Resume Evaluation</span>
								</div>
								<div className="flex items-center gap-2.5">
									<Zap className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
									<span>Improved Resume Generation</span>
								</div>
								<div className="flex items-center gap-2.5">
									<Download className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
									<span>PDF Download</span>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	)
}

export default function CheckoutPage() {
	return (
		<Suspense>
			<CheckoutPageContent />
		</Suspense>
	)
}
