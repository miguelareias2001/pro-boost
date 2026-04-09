"use client"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { ThemeToggle } from "@/components/theme-toggle"
import { CreditBalance } from "@/components/credit-balance"
import { loadStripe } from "@stripe/stripe-js"
import { Elements, CardElement, useStripe, useElements } from "@stripe/react-stripe-js"
import { CREDIT_PACKS, formatPrice, getPerCreditPrice, type PackId } from "@/lib/pricing"
import { validateEmail } from "@/lib/validate-email"
import { ArrowLeft, Shield, CheckCircle, Loader2 } from "lucide-react"

/** Lazy-load Cloudflare Turnstile script, return ready state */
function useTurnstile(): { ready: boolean; getToken: () => Promise<string | null> } {
	const [ready, setReady] = useState(false)

	// Load script on mount
	if (typeof window !== "undefined" && !document.querySelector('script[src*="turnstile"]')) {
		const script = document.createElement("script")
		script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
		script.async = true
		script.defer = true
		script.onload = () => setReady(true)
		document.head.appendChild(script)
	}

	const getToken = async (): Promise<string | null> => {
		if (typeof window === "undefined" || !(window as any).turnstile) return null
		try {
			const el = document.getElementById("turnstile-container")
			if (!el) return null
			return await (window as any).turnstile.getResponse(el) as string | null
		} catch {
			return null
		}
	}

	return { ready, getToken }
}

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!)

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
	const { ready: turnstileReady, getToken: getTurnstileToken } = useTurnstile()
	const [csrfToken, setCsrfToken] = useState<string | null>(null)

	// Fetch CSRF token on mount
	useEffect(() => {
		fetch("/api/csrf-token")
			.then((res) => res.json())
			.then((data) => setCsrfToken(data.token))
			.catch(() => {})
	}, [])

	const handleFormSubmit = async (event: React.FormEvent) => {
		event.preventDefault()
		if (!stripe || !elements) return

		setLoading(true)
		setError(null)

		try {
			// Get Turnstile CAPTCHA token (if available)
			const turnstileToken = await getTurnstileToken()

			// Step 1: Create PaymentIntent via backend (no JWT yet)
			const response = await fetch("/api/create-payment-intent", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					...(turnstileToken && { "x-turnstile-token": turnstileToken }),
					...(csrfToken && { "x-csrf-token": csrfToken }),
				},
				body: JSON.stringify({
					packId: props.packId,
					email: props.customerEmail,
					fullName: props.customerName,
				}),
			})

			const data = await response.json()

			if (!response.ok || !data.clientSecret) {
				setError(data.error || "Failed to initialize payment.")
				setLoading(false)
				return
			}

			// Step 2: Confirm card payment with Stripe
			const cardElement = elements.getElement(CardElement)
			if (!cardElement) {
				setError("Card element not found. Please refresh the page.")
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
				setError(paymentResult.error.message || "Payment failed.")
				setLoading(false)
				return
			}

			if (paymentResult.paymentIntent?.status === "succeeded") {
				// Step 3: Confirm credit purchase via backend (verifies payment, mints JWT)
				try {
					const confirmResponse = await fetch("/api/credits/confirm", {
						method: "POST",
						headers: {
						"Content-Type": "application/json",
						...(csrfToken && { "x-csrf-token": csrfToken }),
					},
					body: JSON.stringify({
						paymentIntentId: paymentResult.paymentIntent.id,
						}),
					})

					const confirmData = await confirmResponse.json()

					if (confirmResponse.ok && confirmData.creditToken) {
						localStorage.setItem("creditToken", confirmData.creditToken)
						props.onPaymentSuccess()
					} else {
						// Payment succeeded but credit confirmation failed
						// User paid but didn't get their token — show recovery message
						setError(
							`Payment succeeded, but credit activation failed: ${confirmData.error || "Unknown error"}. ` +
							"Please use the credit recovery feature with your Payment ID: " +
							paymentResult.paymentIntent.id
						)
					}
				} catch {
					// Network error during confirmation — payment was taken
					setError(
						"Payment succeeded, but we couldn't activate your credits due to a network error. " +
						"Please use the credit recovery feature with your Payment ID: " +
						paymentResult.paymentIntent.id
					)
				}
			}
		} catch {
			setError("An unexpected error occurred. Please try again.")
		} finally {
			setLoading(false)
		}
	}

	return (
		<form onSubmit={handleFormSubmit} className="space-y-4">
			<CardElement
				options={{ hidePostalCode: true }}
				className="p-3 border rounded-md bg-gray-100 dark:bg-gray-800"
			/>
			{error && <p className="text-red-600 text-sm">{error}</p>}
			{/* Cloudflare Turnstile — invisible CAPTCHA */}
			{process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (
				<div
					id="turnstile-container"
					className="cf-turnstile"
					data-sitekey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
					data-callback="onTurnstileSuccess"
					data-theme="light"
				/>
			)}
			<Button type="submit" className="w-full" size="lg" disabled={loading || !stripe || !elements}>
				{loading ? (
					<>
						<Loader2 className="h-4 w-4 animate-spin mr-2" />
						Processing...
					</>
				) : (
					"Pay " + formatPrice(CREDIT_PACKS[props.packId].price)
				)}
			</Button>
			<div className="flex items-center gap-2 text-xs text-gray-500 justify-center">
				<Shield className="h-3 w-3" />
				<span>Secure payment powered by Stripe</span>
			</div>
		</form>
	)
}

function CheckoutPageContent() {
	const router = useRouter()
	const searchParams = useSearchParams()
	const packId = searchParams.get("pack") as PackId | null

	const [customerName, setCustomerName] = useState("")
	const [customerEmail, setCustomerEmail] = useState("")
	const [paymentComplete, setPaymentComplete] = useState(false)

	// Guard: invalid pack
	if (!packId || !(packId in CREDIT_PACKS)) {
		return (
			<div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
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

	// Success state
	if (paymentComplete) {
		return (
			<div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-50 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center">
				<Card className="max-w-md">
					<CardContent className="pt-6 text-center space-y-4">
						<CheckCircle className="h-16 w-16 text-green-500 mx-auto" />
						<h2 className="text-2xl font-bold">Payment Successful!</h2>
						<p className="text-gray-600 dark:text-gray-400">
							{pack.credits} credit{pack.credits !== 1 ? "s have" : " has"} been added to your account.
						</p>
						<Button onClick={() => router.push("/evaluate")} size="lg">
							Start Evaluating Resumes
						</Button>
					</CardContent>
				</Card>
			</div>
		)
	}

	const formReady = customerName.trim().length > 0 && validateEmail(customerEmail).valid

	return (
		<div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
			<div className="absolute top-4 right-4 flex items-center gap-3">
				<CreditBalance />
				<ThemeToggle />
			</div>

			<div className="container mx-auto px-4 max-w-6xl">
				<div className="flex items-center gap-4 mb-8">
					<Button variant="outline" onClick={() => router.push("/pricing")} className="flex items-center gap-2">
						<ArrowLeft className="h-4 w-4" />
						Back
					</Button>
					<div>
						<h1 className="text-3xl font-bold">Complete Your Purchase</h1>
						<p className="text-gray-600 dark:text-gray-400">
							{pack.label} Pack — {pack.credits} credits
						</p>
					</div>
				</div>

				<div className="grid lg:grid-cols-3 gap-8">
					{/* Payment Section */}
					<div className="space-y-6">
						<Card>
							<CardHeader>
								<CardTitle>Your Details</CardTitle>
							</CardHeader>
							<CardContent className="space-y-4">
								<div className="space-y-2">
									<Label htmlFor="fullName">Full Name</Label>
									<Input
										id="fullName"
										placeholder="John Doe"
										value={customerName}
										onChange={(e) => setCustomerName(e.target.value)}
										required
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="email">Email</Label>
									<Input
										id="email"
										type="email"
										placeholder="john@example.com"
										value={customerEmail}
										onChange={(e) => setCustomerEmail(e.target.value)}
										required
									/>
									<p className="text-xs text-gray-500">Used for credit recovery</p>
								</div>
							</CardContent>
						</Card>

						<Card>
							<CardHeader>
								<CardTitle>Payment</CardTitle>
							</CardHeader>
							<CardContent>
								{formReady ? (
									<Elements stripe={stripePromise}>
										<CardPaymentForm
											packId={packId}
											customerName={customerName.trim()}
											customerEmail={customerEmail.trim()}
											onPaymentSuccess={() => setPaymentComplete(true)}
										/>
									</Elements>
								) : (
									<p className="text-sm text-gray-500 text-center py-4">
										Please fill in your name and email to continue
									</p>
								)}
							</CardContent>
						</Card>
					</div>

					{/* Order Summary */}
					<div className="lg:col-span-2">
						<Card className="sticky top-8">
							<CardHeader>
								<CardTitle>Order Summary</CardTitle>
							</CardHeader>
							<CardContent className="space-y-4">
								<div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
									<div>
										<span className="font-medium">{pack.label} Pack</span>
										<div className="text-sm text-gray-500">
											{pack.credits} credit{pack.credits !== 1 ? "s" : ""}
										</div>
									</div>
									<span className="font-semibold">{formatPrice(pack.price)}</span>
								</div>

								<Separator />

								<div className="space-y-2 text-sm">
									<div className="flex justify-between">
										<span className="text-gray-500">Per credit</span>
										<span>{formatPrice(perCredit)}</span>
									</div>
									{pack.savingsPercent > 0 && (
										<div className="flex justify-between text-green-600 font-medium">
											<span>Savings</span>
											<span>{pack.savingsPercent}% off</span>
										</div>
									)}
								</div>

								<Separator />

								<div className="flex justify-between items-center text-lg font-bold">
									<span>Total</span>
									<span className="text-2xl text-blue-600">{formatPrice(pack.price)}</span>
								</div>

								<Separator />

								<div className="space-y-2 text-sm text-gray-500">
									<p className="font-medium text-gray-700 dark:text-gray-300">Each credit includes:</p>
									<div className="flex items-center gap-2">
										<CheckCircle className="h-3.5 w-3.5 text-green-500 shrink-0" />
										<span>AI Resume Evaluation</span>
									</div>
									<div className="flex items-center gap-2">
										<CheckCircle className="h-3.5 w-3.5 text-green-500 shrink-0" />
										<span>Improved Resume Generation</span>
									</div>
									<div className="flex items-center gap-2">
										<CheckCircle className="h-3.5 w-3.5 text-green-500 shrink-0" />
										<span>PDF Download</span>
									</div>
								</div>
							</CardContent>
						</Card>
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
