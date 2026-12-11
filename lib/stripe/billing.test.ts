import { describe, expect, it } from "vitest"
import Stripe from "stripe"
import { applyBillingEvent, parseBillingEvent, type BillingPatch } from "@/lib/stripe/billing"
import { constructStripeEvent } from "@/lib/stripe/verify"

const userId = "11111111-1111-4111-8111-111111111111"

describe("Stripe billing events", () => {
  it("turns a completed subscription checkout into Pro", () => {
    const parsed = parseBillingEvent({
      type: "checkout.session.completed",
      data: {
        object: {
          mode: "subscription",
          customer: "cus_123",
          subscription: "sub_123",
          client_reference_id: userId,
          metadata: { user_id: userId },
        },
      },
    })
    expect(parsed).toMatchObject({
      action: "apply",
      userId,
      patch: { plan: "pro", subscriptionStatus: "active", stripeCustomerId: "cus_123" },
    })
  })

  it("ignores one-time checkouts and unrelated events", () => {
    expect(
      parseBillingEvent({
        type: "checkout.session.completed",
        data: { object: { mode: "payment", metadata: { user_id: userId } } },
      }).action,
    ).toBe("ignore")
    expect(parseBillingEvent({ type: "invoice.paid", data: { object: {} } }).action).toBe("ignore")
  })

  it("keeps Pro while a subscription is past due and drops it when canceled", () => {
    const pastDue = parseBillingEvent({
      type: "customer.subscription.updated",
      data: {
        object: {
          id: "sub_123",
          customer: "cus_123",
          status: "past_due",
          metadata: { user_id: userId },
        },
      },
    })
    expect(pastDue.action === "apply" && pastDue.patch.plan).toBe("pro")

    const canceled = parseBillingEvent({
      type: "customer.subscription.deleted",
      data: { object: { id: "sub_123", customer: "cus_123", status: "canceled", metadata: {} } },
    })
    expect(canceled.action === "apply" && canceled.patch.plan).toBe("free")
    expect(canceled.action === "apply" && canceled.userId).toBeNull()
  })

  it("looks up the customer when the event has no user id", async () => {
    const updates: BillingPatch[] = []
    const result = await applyBillingEvent(
      {
        type: "customer.subscription.deleted",
        data: { object: { id: "sub_123", customer: "cus_123", metadata: {} } },
      },
      {
        findUserIdByCustomerId: async (customerId) => (customerId === "cus_123" ? userId : null),
        updateBilling: async (patch) => {
          updates.push(patch)
        },
      },
    )
    expect(result).toBe("updated")
    expect(updates[0]).toMatchObject({ userId, plan: "free", subscriptionStatus: "canceled" })
  })

  it("does not invent a user when the customer is unknown", async () => {
    const result = await applyBillingEvent(
      {
        type: "customer.subscription.updated",
        data: { object: { id: "sub_x", customer: "cus_missing", status: "active", metadata: {} } },
      },
      {
        findUserIdByCustomerId: async () => null,
        updateBilling: async () => {
          throw new Error("should not update")
        },
      },
    )
    expect(result).toBe("missing_user")
  })
})

describe("Stripe webhook signatures", () => {
  it("accepts a payload signed with the webhook secret and rejects a bad secret", () => {
    const stripe = new Stripe("sk_test_placeholder")
    const payload = JSON.stringify({
      id: "evt_test",
      object: "event",
      type: "customer.subscription.updated",
      data: { object: { id: "sub_123", customer: "cus_123", status: "active", metadata: { user_id: userId } } },
    })
    const secret = "whsec_test_secret"
    const signature = stripe.webhooks.generateTestHeaderString({ payload, secret })
    const event = constructStripeEvent(payload, signature, secret)
    expect(event.type).toBe("customer.subscription.updated")
    expect(() => constructStripeEvent(payload, signature, "whsec_other")).toThrow()
  })
})
