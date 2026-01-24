import { type NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"
import type { PaymentIntentRequest } from "@/lib/types"
import { calculatePrice, euroToCents, PRICING, getResumePriceAfterEval } from "@/lib/pricing"

// Initialize Stripe with proper error handling for missing API key
const stripe = process.env.STRIPE_SECRET_KEY 
  ? new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: "2025-08-27.basil", // Use stable API version
    })
  : null

export async function POST(req: NextRequest) {
  try {
    // Check if Stripe is properly configured
    if (!stripe) {
      return NextResponse.json(
        { error: "Stripe API key not configured. Please add STRIPE_SECRET_KEY to environment variables." },
        { status: 500 }
      )
    }

    const { amount, types, styles, formData, fromEvaluation }: PaymentIntentRequest = await req.json()

    // Validate required parameters
    if (!amount || !types || !formData) {
      return NextResponse.json(
        { error: "Missing required parameters: amount, types, and formData are required." },
        { status: 400 }
      )
    }

    // Validate amount matches calculated pricing
    let expectedAmount: number

    // Check if this is a service type (like resume-evaluation)
    if (types.length === 1 && typeof types[0] === "string" && types[0] in PRICING.services) {
      const serviceType = types[0] as keyof typeof PRICING.services
      expectedAmount = euroToCents(PRICING.services[serviceType])
    } else if (fromEvaluation && types.length === 1 && types[0] === "resume") {
      // Post-evaluation resume generation with 15% discount
      expectedAmount = euroToCents(getResumePriceAfterEval())
    } else {
      // Regular document types
      expectedAmount = euroToCents(calculatePrice(types as any))
    }
    
    if (amount !== expectedAmount) {
      console.warn(`Amount mismatch: received ${amount}, expected ${expectedAmount}`)
      return NextResponse.json(
        { error: "Invalid payment amount. Please refresh and try again." },
        { status: 400 }
      )
    }

    // Create Payment Intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: "eur",
      metadata: {
        types: JSON.stringify(types),
        styles: JSON.stringify(styles || []),
        customerName: formData.fullName || "Unknown",
        customerEmail: formData.email || "Unknown",
      },
    })

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
    })
  } catch (error) {
    console.error("Stripe error:", error)
    
    // Provide more detailed error information
    if (error instanceof Error) {
      return NextResponse.json(
        { error: `Payment processing error: ${error.message}` },
        { status: 500 }
      )
    }
    
    return NextResponse.json(
      { error: "Payment processing error" },
      { status: 500 }
    )
  }
}
