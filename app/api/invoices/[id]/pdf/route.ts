import { NextResponse } from "next/server";
import { buildInvoicePdf } from "@/lib/pdf";
import { businessToday, effectiveInvoiceStatus } from "@/lib/format";
import { loadOwnedInvoice } from "@/lib/invoice-load";
import { requireUser } from "@/lib/session";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { profile } = await requireUser();
  const { id } = await context.params;
  const invoice = await loadOwnedInvoice(Number(id));
  if (!invoice) return new NextResponse("Not found", { status: 404 });
  const bytes = await buildInvoicePdf({
    number: invoice.number,
    status: effectiveInvoiceStatus(invoice.status, invoice.dueDate, businessToday(profile.timezone)),
    currency: invoice.currency,
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    notes: invoice.notes,
    taxComponents: invoice.taxComponents,
    items: invoice.items,
    businessName: invoice.businessName,
    businessLines: invoice.businessLines,
    taxNumber: invoice.taxNumber,
    payment: invoice.payment,
    clientName: invoice.clientName,
    clientLines: invoice.clientLines,
  });
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoice.number}.pdf"`,
    },
  });
}
