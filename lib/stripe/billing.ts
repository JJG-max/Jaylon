import { planForSubscriptionStatus } from "@/lib/plans"

export type BillingPatch = {
  userId: string
  plan: "free" | "pro"
  subscriptionStatus: string
  stripeCustomerId: string | null
  stripeSubscriptionId: string | null
}

export type StripeEventLike = {
  type: string
  data: { object: Record<string, unknown> }
}

export type ParsedBillingEvent =
  | { action: "ignore" }
  | {
      action: "apply"
      userId: string | null
      customerId: string | null
      patch: Omit<BillingPatch, "userId">
    }

function asId(value: unknown): string | null {
  if (typeof value === "string" && value.length > 0) return value
  if (value && typeof value === "object" && "id" in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === "string" && id.length > 0) return id
  }
  return null
}

function metadataUserId(object: Record<string, unknown>): string | null {
  const metadata = object.metadata
  if (metadata && typeof metadata === "object" && metadata !== null && "user_id" in metadata) {
    const userId = (metadata as { user_id?: unknown }).user_id
    if (typeof userId === "string" && userId.length > 0) return userId
  }
  if (typeof object.client_reference_id === "string" && object.client_reference_id.length > 0) {
    return object.client_reference_id
  }
  return null
}

export function parseBillingEvent(event: StripeEventLike): ParsedBillingEvent {
  const object = event.data?.object
  if (!object || typeof object !== "object") return { action: "ignore" }

  if (event.type === "checkout.session.completed") {
    if (object.mode !== "subscription") return { action: "ignore" }
    const customerId = asId(object.customer)
    const subscriptionId = asId(object.subscription)
    return {
      action: "apply",
      userId: metadataUserId(object),
      customerId,
      patch: {
        plan: "pro",
        subscriptionStatus: "active",
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscriptionId,
      },
    }
  }

  if (
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const status =
      event.type === "customer.subscription.deleted"
        ? "canceled"
        : typeof object.status === "string"
          ? object.status
          : "canceled"
    return {
      action: "apply",
      userId: metadataUserId(object),
      customerId: asId(object.customer),
      patch: {
        plan: planForSubscriptionStatus(status),
        subscriptionStatus: status,
        stripeCustomerId: asId(object.customer),
        stripeSubscriptionId: asId(object.id),
      },
    }
  }

  return { action: "ignore" }
}

export type BillingStore = {
  findUserIdByCustomerId: (customerId: string) => Promise<string | null>
  updateBilling: (patch: BillingPatch) => Promise<void>
}

export async function applyBillingEvent(
  event: StripeEventLike,
  store: BillingStore,
): Promise<"updated" | "ignored" | "missing_user"> {
  const parsed = parseBillingEvent(event)
  if (parsed.action === "ignore") return "ignored"

  let userId = parsed.userId
  if (!userId && parsed.customerId) {
    userId = await store.findUserIdByCustomerId(parsed.customerId)
  }
  if (!userId) return "missing_user"

  await store.updateBilling({ userId, ...parsed.patch })
  return "updated"
}
