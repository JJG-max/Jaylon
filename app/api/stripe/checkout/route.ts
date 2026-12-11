import { NextResponse } from "next/server";
import Stripe from "stripe";
import { requireUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { appUrl } from "@/lib/supabase/env";

export async function POST() {
  const { profile, email } = await requireUser();
  const origin = appUrl();
  const key = process.env.STRIPE_SECRET_KEY;
  const price = process.env.STRIPE_PRICE_PRO;
  if (!key) return NextResponse.redirect(`${origin}/app/settings?billing=missing_key`);
  if (!price) return NextResponse.redirect(`${origin}/app/settings?billing=missing_price`);

  try {
    const stripe = new Stripe(key);
    const admin = createAdminClient();
    let customerId = profile.stripe_customer_id;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: email || profile.email,
        name: profile.full_name,
        metadata: { user_id: profile.id },
      });
      customerId = customer.id;
      await admin.from("profiles").update({ stripe_customer_id: customerId }).eq("id", profile.id);
    }
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: profile.id,
      line_items: [{ price, quantity: 1 }],
      success_url: `${origin}/app/settings?billing=success`,
      cancel_url: `${origin}/app/settings?billing=cancel`,
      allow_promotion_codes: true,
      metadata: { user_id: profile.id },
      subscription_data: { metadata: { user_id: profile.id } },
    });
    if (!session.url) return NextResponse.redirect(`${origin}/app/settings?billing=stripe`);
    return NextResponse.redirect(session.url);
  } catch {
    return NextResponse.redirect(`${origin}/app/settings?billing=stripe`);
  }
}
