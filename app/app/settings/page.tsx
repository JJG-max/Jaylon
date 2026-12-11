import { Suspense } from "react";
import { FREE_CLIENT_LIMIT, FREE_INVOICE_LIMIT, isProPlan } from "@/lib/plans";
import { proPriceLabel } from "@/lib/supabase/env";
import { requireUser, usageCounts } from "@/lib/session";
import { SettingsForm } from "@/components/settings-form";
import { Notice, PageTitle } from "@/components/ui";

export const instant = false;
export const metadata = { title: "Settings" };

const billingCopy: Record<string, string> = {
  success: "Checkout finished. Your plan updates when Stripe tells DueNorth, usually within a minute. The webhook has to be running.",
  cancel: "Checkout was cancelled. You are still on your current plan.",
  missing_key: "Add STRIPE_SECRET_KEY before opening checkout.",
  missing_price: "Add STRIPE_PRICE_PRO. That is the price ID from Stripe, starting with price_.",
  portal: "Subscribe once before opening the billing portal.",
  stripe: "Stripe did not open that page. Check the secret key and price ID.",
};

export default function SettingsPage({ searchParams }: { searchParams: Promise<{ billing?: string }> }) {
  return (
    <Suspense fallback={<p>Loading settings…</p>}>
      <Settings searchParams={searchParams} />
    </Suspense>
  );
}

async function Settings({ searchParams }: { searchParams: Promise<{ billing?: string }> }) {
  const { billing } = await searchParams;
  const { supabase, profile } = await requireUser();
  const usage = await usageCounts(supabase);
  const pro = isProPlan(profile.plan);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div>
        <PageTitle title="Business details" />
        <SettingsForm profile={profile} />
      </div>
      <aside className="h-fit space-y-4 rounded-3xl bg-pine p-5 text-card">
        <Notice message={billing ? billingCopy[billing] ?? billingCopy.stripe : undefined} />
        <p className="text-xs uppercase tracking-[0.16em] text-card/60">Plan</p>
        <p className="font-serif text-3xl">{pro ? "Pro" : "Free"}</p>
        <p className="text-sm text-card/80">{pro ? "Unlimited clients and invoices." : `${usage.clients}/${FREE_CLIENT_LIMIT} clients · ${usage.invoices}/${FREE_INVOICE_LIMIT} invoices`}</p>
        <p className="text-sm text-card/70">Pro is {proPriceLabel()}. Stripe charges the price you created, not this label.</p>
        {!pro ? (
          <form action="/api/stripe/checkout" method="post">
            <button className="rounded-full bg-copper px-4 py-2 text-sm">Upgrade to Pro</button>
          </form>
        ) : (
          <form action="/api/stripe/portal" method="post">
            <button className="rounded-full bg-card px-4 py-2 text-sm text-pine">Manage billing</button>
          </form>
        )}
        <p className="text-xs text-card/60">Status: {profile.subscription_status}</p>
      </aside>
    </div>
  );
}
