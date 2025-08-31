import { type NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-05-28.basil",
})

export async function POST(req: NextRequest) {
  try {
    const { amount, types, styles, formData } = await req.json()

    // Create Payment Intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: "usd",
      metadata: {
        types: JSON.stringify(types),
        styles: JSON.stringify(styles),
        customerName: formData.fullName,
        customerEmail: formData.email,
      },
    })

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
    })
  } catch (error) {
    console.error("Stripe error:", error)
    return NextResponse.json({ error: "Payment processing error" }, { status: 500 })
  }
}
