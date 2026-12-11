export const FREE_CLIENT_LIMIT = 5
export const FREE_INVOICE_LIMIT = 5

export function isProPlan(plan: string): boolean {
  return plan === "pro"
}

export function planForSubscriptionStatus(status: string): "free" | "pro" {
  if (status === "active" || status === "trialing" || status === "past_due") return "pro"
  return "free"
}
