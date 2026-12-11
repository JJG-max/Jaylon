import Stripe from "stripe"

export function constructStripeEvent(payload: string, signature: string, secret: string) {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_placeholder")
  return stripe.webhooks.constructEvent(payload, signature, secret)
}
