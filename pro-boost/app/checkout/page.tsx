"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, CreditCard, FileText, Mail, Package, Shield, Clock } from "lucide-react"
import { loadStripe } from "@stripe/stripe-js"
import { Elements, CardElement, useStripe, useElements } from "@stripe/react-stripe-js"
import type { DocumentType, FormData, StyleType } from "@/lib/types"
import { PRICING, calculatePrice, formatPrice, euroToCents, getPriceBreakdown, getResumePriceAfterEval } from "@/lib/pricing"
import { hasEvaluationContext } from "@/lib/evaluate/summary"

interface PaymentFormProps {
  amount: number
  types: DocumentType[]
  styles: StyleType[]
  formData: FormData | null
  fromEvaluation?: boolean
}

const documentOptions = {
  resume: { title: "Resume", price: PRICING.individual.resume, icon: FileText },
  "business-card": { title: "Business Card", price: PRICING.individual["business-card"], icon: CreditCard },
  "email-signature": { title: "Email Signature", price: PRICING.individual["email-signature"], icon: Mail },
}

const styles = {
  modern: "Modern",
  classic: "Classic",
  creative: "Creative",
  minimal: "Minimal",
  corporate: "Corporate",
  vibrant: "Vibrant",
}

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!)

function PaymentForm({ amount, types, styles, formData, fromEvaluation }: PaymentFormProps) {
  const stripe = useStripe()
  const elements = useElements()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    // Cria o Payment Intent no backend
    const res = await fetch("/api/create-payment-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount, types, styles, formData, fromEvaluation }),
    })
    const data = await res.json()
    if (!data.clientSecret) {
      setError("Erro ao criar pagamento.")
      setLoading(false)
      return
    }

    const cardElement = elements?.getElement(CardElement)
    if (!cardElement) {
      setError("Card element not found")
      return
    }

    // Confirma o pagamento com Stripe.js
    const result = await stripe?.confirmCardPayment(data.clientSecret, {
      payment_method: {
        card: cardElement,
        billing_details: {
          name: formData?.fullName,
          email: formData?.email,
        },
      },
    })

    if (result?.error) {
      setError(result.error.message || "Erro no pagamento.")
      setLoading(false)
    } else if (result?.paymentIntent?.status === "succeeded") {
      setSuccess(true)
      setLoading(false)
      
      // Redirect to generate page after successful payment
      const params = new URLSearchParams()
      types.forEach((type) => params.append("types", type))
      
      // Small delay to show success message
      setTimeout(() => {
        window.location.href = `/generate?${params.toString()}`
      }, 2000)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <CardElement options={{ hidePostalCode: true }} className="p-3 border rounded-lg bg-gray-100 dark:bg-gray-800" />
      {error && <div className="text-red-600 text-sm">{error}</div>}
      {success ? (
        <div className="space-y-4">
          <div className="text-green-600 font-bold text-center">Payment successful!</div>
          <div className="text-sm text-center text-gray-600">Redirecting to document generation...</div>
        </div>
      ) : (
        <Button type="submit" className="w-full" size="lg" disabled={loading || !stripe || !elements}>
          {loading ? "Processing..." : `Pay $${amount / 100}`}
        </Button>
      )}
    </form>
  )
}

export default function CheckoutPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const selectedTypes = searchParams.getAll("types") as DocumentType[]

  const [selectedStyles, setSelectedStyles] = useState<StyleType[]>([])
  const [formData, setFormData] = useState<FormData | null>(null)
  const [hasEvalContext, setHasEvalContext] = useState(false)

  useEffect(() => {
    // Load saved data
    const savedStyles = localStorage.getItem("selectedStyles")
    const savedFormData = localStorage.getItem("formData")

    if (savedStyles) setSelectedStyles(JSON.parse(savedStyles))
    if (savedFormData) setFormData(JSON.parse(savedFormData))

    // Check if coming from evaluation flow
    const fromEval = searchParams.get("fromEvaluation") === "true"
    const evalContextExists = hasEvaluationContext()
    setHasEvalContext(fromEval && evalContextExists && selectedTypes.includes("resume"))
  }, [])

  const calculateTotal = () => {
    if (hasEvalContext && selectedTypes.length === 1 && selectedTypes[0] === "resume") {
      return getResumePriceAfterEval()
    }
    return calculatePrice(selectedTypes)
  }

  const calculateTotalFiles = () => {
    return selectedTypes.length * selectedStyles.length
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="outline" onClick={() => router.back()} className="flex items-center gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div>
            <h1 className="text-3xl font-bold">Complete Your Order</h1>
            <p className="text-gray-600 dark:text-gray-400">Review your selection and proceed to payment</p>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Order Summary */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h3 className="font-semibold mb-4">Selected Documents</h3>
                  <div className="space-y-3">
                    {selectedTypes.map((type) => {
                      const option = documentOptions[type as keyof typeof documentOptions]
                      const Icon = option.icon
                      return (
                        <div
                          key={type}
                          className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg"
                        >
                          <div className="flex items-center gap-3">
                            <div className="bg-blue-100 dark:bg-blue-900 p-2 rounded-lg">
                              <Icon className="h-5 w-5 text-blue-600" />
                            </div>
                            <div>
                              <span className="font-medium">{option.title}</span>
                              <div className="text-sm text-gray-500">AI-generated per style</div>
                            </div>
                          </div>
                          <span className="font-semibold">
                            {hasEvalContext && type === "resume"
                              ? (
                                <>
                                  <span className="line-through text-gray-400 mr-2">{formatPrice(option.price)}</span>
                                  {formatPrice(getResumePriceAfterEval())}
                                </>
                              )
                              : formatPrice(option.price)
                            }
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <Separator />

                <div>
                  <h3 className="font-semibold mb-4">Selected Styles</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedStyles.map((styleId) => (
                      <Badge key={styleId} variant="secondary" className="px-3 py-1">
                        {styles[styleId as keyof typeof styles]}
                      </Badge>
                    ))}
                  </div>
                </div>

                <Separator />

                <div>
                  <h3 className="font-semibold mb-4">Generation Details</h3>
                  <div className="grid md:grid-cols-3 gap-4 text-center">
                    <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                      <div className="text-2xl font-bold text-blue-600">{calculateTotalFiles()}</div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">Total Files</div>
                    </div>
                    <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                      <div className="text-2xl font-bold text-green-600">{selectedStyles.length}</div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">Styles Applied</div>
                    </div>
                    <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
                      <div className="text-2xl font-bold text-purple-600">1</div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">Per Style</div>
                    </div>
                  </div>
                </div>

                {selectedTypes.length === 3 && (
                  <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg border border-green-200 dark:border-green-800">
                    <div className="flex items-center gap-3">
                      <div className="bg-green-100 dark:bg-green-900/30 p-2 rounded-full">
                        <Package className="h-5 w-5 text-green-600" />
                      </div>
                      <div>
                        <div className="font-semibold text-green-700 dark:text-green-300">Complete Bundle Discount</div>
                        <div className="text-sm text-green-600 dark:text-green-400">
                          {getPriceBreakdown(selectedTypes).discount > 0 && 
                            `Save ${formatPrice(getPriceBreakdown(selectedTypes).discount)} (${getPriceBreakdown(selectedTypes).savings}% off)!`
                          }
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Payment Section */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Payment Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {hasEvalContext && (
                  <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-lg border border-green-200 dark:border-green-800 mb-4">
                    <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-300">
                      <Badge className="bg-green-500 text-white">15% OFF</Badge>
                      <span>Evaluation discount applied - you saved €0.75!</span>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  {selectedTypes.map((type) => {
                    const option = documentOptions[type as keyof typeof documentOptions]
                    const displayPrice = hasEvalContext && type === "resume"
                      ? getResumePriceAfterEval()
                      : option.price
                    return (
                      <div key={type} className="flex justify-between text-sm">
                        <span>{option.title}</span>
                        <span>
                          {hasEvalContext && type === "resume" ? (
                            <>
                              <span className="line-through text-gray-400 mr-2">{formatPrice(option.price)}</span>
                              {formatPrice(displayPrice)}
                            </>
                          ) : (
                            formatPrice(displayPrice)
                          )}
                        </span>
                      </div>
                    )
                  })}
                  {selectedTypes.length === 3 && (
                    <div className="flex justify-between text-sm text-green-600 font-medium">
                      <span>Bundle Discount</span>
                      <span>-{formatPrice(getPriceBreakdown(selectedTypes).discount)}</span>
                    </div>
                  )}
                </div>

                <Separator />

                <div className="flex justify-between items-center text-lg font-bold">
                  <span>Total:</span>
                  <span className="text-2xl text-blue-600">{formatPrice(calculateTotal())}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5" />
                  Payment Method
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <Elements stripe={stripePromise}>
                  <PaymentForm amount={euroToCents(calculateTotal())} types={selectedTypes} styles={selectedStyles} formData={formData} fromEvaluation={hasEvalContext} />
                </Elements>

                <div className="flex items-center gap-2 text-xs text-gray-500 justify-center">
                  <Shield className="h-3 w-3" />
                  <span>Secure payment powered by Stripe</span>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gray-50 dark:bg-gray-800">
              <CardContent className="pt-6">
                <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 mb-2">
                  <Clock className="h-4 w-4" />
                  <span className="font-medium">What happens next?</span>
                </div>
                <ul className="text-xs text-gray-500 space-y-1">
                  <li>• Payment processing (instant)</li>
                  <li>• AI document generation (2-3 minutes)</li>
                  <li>• Download ready files</li>
                  <li>• Email confirmation sent</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
