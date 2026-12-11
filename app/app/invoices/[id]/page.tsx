import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteDraftInvoice, markInvoiceOverdue, markInvoicePaid, markInvoiceSent } from "@/lib/actions/invoices";
import { appUrl } from "@/lib/supabase/env";
import { businessToday, effectiveInvoiceStatus } from "@/lib/format";
import { loadOwnedInvoice } from "@/lib/invoice-load";
import { ppmToPercent } from "@/lib/tax";
import { requireUser } from "@/lib/session";
import { CopyLink } from "@/components/copy-link";
import { InvoiceDocument } from "@/components/invoice-document";
import { InvoiceForm } from "@/components/invoice-form";
import { PageTitle } from "@/components/ui";

export const instant = false;

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const invoiceId = Number(id);
  if (!Number.isInteger(invoiceId)) notFound();
  const [{ supabase, profile }, invoice] = await Promise.all([requireUser(), loadOwnedInvoice(invoiceId)]);
  if (!invoice) notFound();
  const { data: contacts } = await supabase.from("contacts").select("id, name").order("name");
  const today = businessToday(profile.timezone);
  const displayStatus = effectiveInvoiceStatus(invoice.status, invoice.dueDate, today);
  const publicHref = `${appUrl()}/i/${invoice.publicToken}`;

  return (
    <div className="space-y-8">
      <PageTitle title={invoice.number} eyebrow="Invoice" />
      <div className="flex flex-wrap gap-2">
        {invoice.status === "draft" ? (
          <form action={markInvoiceSent}>
            <input type="hidden" name="id" value={invoice.id} />
            <button className="rounded-full bg-pine px-4 py-2 text-sm text-card">Mark sent</button>
          </form>
        ) : null}
        {invoice.status !== "paid" ? (
          <form action={markInvoicePaid}>
            <input type="hidden" name="id" value={invoice.id} />
            <button className="rounded-full border border-line bg-card px-4 py-2 text-sm">Mark paid</button>
          </form>
        ) : null}
        {displayStatus !== "overdue" && invoice.status !== "paid" && invoice.status !== "draft" ? (
          <form action={markInvoiceOverdue}>
            <input type="hidden" name="id" value={invoice.id} />
            <button className="rounded-full border border-line bg-card px-4 py-2 text-sm">Mark overdue</button>
          </form>
        ) : null}
        {invoice.status !== "draft" ? <CopyLink href={publicHref} /> : <span className="self-center text-sm text-ink-soft">Public link appears once it is sent.</span>}
        <a href={`/api/invoices/${invoice.id}/pdf`} className="rounded-full border border-line bg-card px-4 py-2 text-sm">
          Download PDF
        </a>
        {invoice.status === "draft" ? (
          <form action={deleteDraftInvoice}>
            <input type="hidden" name="id" value={invoice.id} />
            <button className="rounded-full px-4 py-2 text-sm text-danger">Delete draft</button>
          </form>
        ) : null}
      </div>
      <InvoiceDocument
        number={invoice.number}
        status={displayStatus}
        currency={invoice.currency}
        issueDate={invoice.issueDate}
        dueDate={invoice.dueDate}
        notes={invoice.notes}
        taxComponents={invoice.taxComponents}
        items={invoice.items}
        businessName={invoice.businessName}
        businessLines={invoice.businessLines}
        taxNumber={invoice.taxNumber}
        payment={invoice.payment}
        clientName={invoice.clientName}
        clientLines={invoice.clientLines}
      />
      <details className="rounded-3xl border border-line bg-card p-4">
        <summary className="cursor-pointer font-medium">Edit invoice</summary>
        <div className="mt-4">
          <InvoiceForm
            plan={profile.plan}
            contacts={contacts ?? []}
            initial={{
              id: invoice.id,
              contactId: invoice.contactId,
              currency: invoice.currency,
              taxCode: invoice.taxCode,
              customPercent: invoice.taxCode === "custom" ? customPercent(invoice.taxComponents) : "",
              issueDate: invoice.issueDate,
              dueDate: invoice.dueDate,
              notes: invoice.notes,
              autoRemind: invoice.autoRemind,
              followUpDate: "",
              items: invoice.items.map((item) => ({
                description: item.description,
                quantity: String(item.quantity),
                unitAmount: (item.unit_amount_cents / 100).toFixed(2),
              })),
            }}
          />
        </div>
      </details>
      <p className="text-sm text-ink-soft">
        Need a reminder? <Link href="/app/follow-ups" className="text-pine">Open follow-ups</Link>
      </p>
    </div>
  );
}

function customPercent(components: unknown) {
  if (!Array.isArray(components) || components.length === 0) return "";
  const ppm = components[0]?.ppm;
  return typeof ppm === "number" ? ppmToPercent(ppm) : "";
}
