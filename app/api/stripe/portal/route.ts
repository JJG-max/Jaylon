import { NextResponse } from "next/server";
import Stripe from "stripe";
import { requireUser } from "@/lib/session";
import { appUrl } from "@/lib/supabase/env";

export async function POST() {
  const { profile } = await requireUser();
  const origin = appUrl();
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return NextResponse.redirect(`${origin}/app/settings?billing=missing_key`);
  if (!profile.stripe_customer_id) return NextResponse.redirect(`${origin}/app/settings?billing=portal`);

  try {
    const stripe = new Stripe(key);
    const session = await stripe.billingPortal.sessions.create({
      customer: profile.stripe_customer_id,
      return_url: `${origin}/app/settings`,
    });
    return NextResponse.redirect(session.url);
  } catch {
    return NextResponse.redirect(`${origin}/app/settings?billing=stripe`);
  }
}
