import Link from "next/link";
import { businessToday, effectiveInvoiceStatus, formatDate, formatMoney } from "@/lib/format";
import { totalsFromStoredItems } from "@/lib/invoice-math";
import { requireUser } from "@/lib/session";
import { Empty, PageTitle, StatusPill } from "@/components/ui";

export const instant = false;
export const metadata = { title: "Invoices" };

export default async function InvoicesPage() {
  const { supabase, profile } = await requireUser();
  const today = businessToday(profile.timezone);
  const { data } = await supabase
    .from("invoices")
    .select("id, number, status, currency, due_date, tax_components, contacts(name), invoice_items(quantity, unit_amount_cents)")
    .order("id", { ascending: false });
  const invoices = data ?? [];

  return (
    <div>
      <PageTitle
        title="Invoices"
        action={
          <Link href="/app/invoices/new" className="rounded-full bg-copper-deep px-4 py-2 text-sm text-card">
            New invoice
          </Link>
        }
      />
      {invoices.length === 0 ? (
        <Empty title="No invoices yet" body="The first one can be a draft. You decide when it is sent." href="/app/invoices/new" action="Create an invoice" />
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-line bg-card">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-medium">Invoice</th>
                <th className="px-4 py-3 font-medium">Client</th>
                <th className="px-4 py-3 font-medium">Due</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => {
                const contact = Array.isArray(invoice.contacts) ? invoice.contacts[0] : invoice.contacts;
                const items = (invoice.invoice_items ?? []) as { quantity: string | number; unit_amount_cents: number }[];
                const total = totalsFromStoredItems(items, invoice.tax_components).totalCents;
                const status = effectiveInvoiceStatus(invoice.status, invoice.due_date, today);
                return (
                  <tr key={invoice.id} className="border-t border-line">
                    <td className="px-4 py-3">
                      <Link href={`/app/invoices/${invoice.id}`} className="font-medium">
                        {invoice.number}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{contact?.name ?? "—"}</td>
                    <td className="px-4 py-3">{formatDate(invoice.due_date)}</td>
                    <td className="px-4 py-3">
                      <StatusPill status={status} />
                    </td>
                    <td className="px-4 py-3 text-right">{formatMoney(total, invoice.currency)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
