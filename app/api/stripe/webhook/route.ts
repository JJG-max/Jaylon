import { NextResponse } from "next/server";
import { applyBillingEvent, type StripeEventLike } from "@/lib/stripe/billing";
import { constructStripeEvent } from "@/lib/stripe/verify";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) {
    return NextResponse.json({ error: "Webhook secret is not configured." }, { status: 400 });
  }

  const payload = await request.text();
  let event: StripeEventLike & { id: string };
  try {
    const parsed = constructStripeEvent(payload, signature, secret);
    event = parsed as unknown as StripeEventLike & { id: string };
  } catch {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error: insertError } = await admin.from("stripe_events").insert({ id: event.id });
  if (insertError?.code === "23505") return NextResponse.json({ received: true, duplicate: true });
  if (insertError) return NextResponse.json({ error: "Could not record the event." }, { status: 500 });

  try {
    const result = await applyBillingEvent(event, {
      findUserIdByCustomerId: async (customerId) => {
        const { data } = await admin.from("profiles").select("id").eq("stripe_customer_id", customerId).maybeSingle();
        return (data?.id as string | undefined) ?? null;
      },
      updateBilling: async (patch) => {
        const { error } = await admin
          .from("profiles")
          .update({
            plan: patch.plan,
            subscription_status: patch.subscriptionStatus,
            stripe_customer_id: patch.stripeCustomerId,
            stripe_subscription_id: patch.stripeSubscriptionId,
          })
          .eq("id", patch.userId);
        if (error) throw new Error(error.message);
      },
    });
    return NextResponse.json({ received: true, result });
  } catch {
    await admin.from("stripe_events").delete().eq("id", event.id);
    return NextResponse.json({ error: "Handler failed." }, { status: 500 });
  }
}
