import Link from "next/link";
import { businessToday, effectiveInvoiceStatus, formatDate, formatMoney } from "@/lib/format";
import { totalsFromStoredItems } from "@/lib/invoice-math";
import { requireUser } from "@/lib/session";
import { PageTitle, StatusPill } from "@/components/ui";

export const instant = false;
export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { supabase, profile } = await requireUser();
  const today = businessToday(profile.timezone);
  const [{ data: invoices }, { data: followUps }, { data: activity }] = await Promise.all([
    supabase
      .from("invoices")
      .select("id, number, status, currency, due_date, tax_components, contacts(name), invoice_items(quantity, unit_amount_cents)"),
    supabase
      .from("follow_ups")
      .select("id, scheduled_for, status, kind, contacts(name), invoices(number)")
      .in("status", ["scheduled", "drafted"])
      .order("scheduled_for")
      .limit(6),
    supabase.from("activities").select("id, summary, created_at").order("created_at", { ascending: false }).limit(6),
  ]);

  const rows = (invoices ?? []).map((invoice) => {
    const contact = Array.isArray(invoice.contacts) ? invoice.contacts[0] : invoice.contacts;
    const items = (invoice.invoice_items ?? []) as { quantity: string | number; unit_amount_cents: number }[];
    const total = totalsFromStoredItems(items, invoice.tax_components).totalCents;
    const status = effectiveInvoiceStatus(invoice.status, invoice.due_date, today);
    return { ...invoice, contactName: contact?.name ?? "No client", total, displayStatus: status };
  });

  const outstanding = sum(rows.filter((row) => row.displayStatus === "sent" || row.displayStatus === "overdue"));
  const paid = sum(rows.filter((row) => row.status === "paid"));
  const overdue = rows.filter((row) => row.displayStatus === "overdue");

  return (
    <div>
      <PageTitle eyebrow={profile.business_name || "Studio"} title={`Hello, ${profile.full_name.split(" ")[0] || "there"}`} />
      <section className="grid gap-3 md:grid-cols-3">
        <Stat label="Outstanding" value={moneyLine(outstanding)} />
        <Stat label="Paid" value={moneyLine(paid)} />
        <Stat label="Overdue" value={String(overdue.length)} hint={overdue.length ? "Needs a follow-up" : "Nothing late"} />
      </section>
      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="font-serif text-2xl">Overdue invoices</h2>
          <div className="mt-3 space-y-2">
            {overdue.length === 0 ? <p className="text-sm text-ink-soft">No overdue invoices.</p> : null}
            {overdue.map((invoice) => (
              <Link key={invoice.id} href={`/app/invoices/${invoice.id}`} className="flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3">
                <span>
                  <span className="font-medium">{invoice.number}</span>
                  <span className="mt-0.5 block text-sm text-ink-soft">{invoice.contactName}</span>
                </span>
                <span className="text-right">
                  <span className="block">{formatMoney(invoice.total, invoice.currency)}</span>
                  <StatusPill status="overdue" />
                </span>
              </Link>
            ))}
          </div>
        </div>
        <div>
          <h2 className="font-serif text-2xl">Upcoming follow-ups</h2>
          <div className="mt-3 space-y-2">
            {(followUps ?? []).length === 0 ? <p className="text-sm text-ink-soft">Nothing scheduled.</p> : null}
            {(followUps ?? []).map((item) => {
              const contact = Array.isArray(item.contacts) ? item.contacts[0] : item.contacts;
              const invoice = Array.isArray(item.invoices) ? item.invoices[0] : item.invoices;
              return (
                <Link key={item.id} href="/app/follow-ups" className="block rounded-2xl border border-line bg-card px-4 py-3">
                  <span className="font-medium">{contact?.name ?? "Client"}</span>
                  <span className="mt-0.5 block text-sm text-ink-soft">
                    {formatDate(item.scheduled_for)} · {invoice?.number ?? item.kind}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
      <section className="mt-8">
        <h2 className="font-serif text-2xl">Recent activity</h2>
        <ul className="mt-3 space-y-2">
          {(activity ?? []).map((item) => (
            <li key={item.id} className="text-sm text-ink-soft">
              <span className="text-ink">{item.summary}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <article className="rounded-3xl border border-line bg-card p-5">
      <p className="text-xs uppercase tracking-[0.14em] text-ink-soft">{label}</p>
      <p className="mt-2 font-serif text-3xl">{value}</p>
      {hint ? <p className="mt-1 text-sm text-ink-soft">{hint}</p> : null}
    </article>
  );
}

function sum(rows: { currency: string; total: number }[]) {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.currency, (totals.get(row.currency) ?? 0) + row.total);
  return totals;
}

function moneyLine(totals: Map<string, number>) {
  if (totals.size === 0) return formatMoney(0, "CAD");
  return [...totals.entries()].map(([currency, cents]) => formatMoney(cents, currency)).join(" · ");
}
