import { notFound } from "next/navigation";
import { io } from "next/cache";
import { InvoiceDocument } from "@/components/invoice-document";
import { Logo } from "@/components/logo";
import { businessToday, effectiveInvoiceStatus } from "@/lib/format";
import { loadPublicInvoice } from "@/lib/invoice-load";

export const instant = false;

export default async function PublicInvoicePage({ params }: { params: Promise<{ token: string }> }) {
  await io();
  const { token } = await params;
  const invoice = await loadPublicInvoice(token);
  if (!invoice) notFound();
  const status = effectiveInvoiceStatus(invoice.status, invoice.dueDate, businessToday(invoice.profile.timezone || "America/Toronto"));
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <Logo />
        <a href={`/i/${token}/pdf`} className="rounded-full border border-line bg-card px-4 py-2 text-sm">
          Download PDF
        </a>
      </div>
      <InvoiceDocument
        number={invoice.number}
        status={status}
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
    </main>
  );
}
