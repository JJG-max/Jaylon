import { NextResponse } from "next/server";
import { buildInvoicePdf } from "@/lib/pdf";
import { businessToday, effectiveInvoiceStatus } from "@/lib/format";
import { loadPublicInvoice } from "@/lib/invoice-load";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const invoice = await loadPublicInvoice(token);
  if (!invoice) return new NextResponse("Not found", { status: 404 });
  const bytes = await buildInvoicePdf({
    number: invoice.number,
    status: effectiveInvoiceStatus(invoice.status, invoice.dueDate, businessToday(invoice.profile.timezone || "America/Toronto")),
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
