import { PDFDocument, StandardFonts, rgb } from "pdf-lib"
import { formatDate, formatMoney } from "@/lib/format"
import { totalsFromStoredItems } from "@/lib/invoice-math"
import { componentLabel, type TaxComponent } from "@/lib/tax"

export type InvoicePdfInput = {
  number: string
  status: string
  currency: string
  issueDate: string
  dueDate: string
  notes: string
  taxComponents: unknown
  items: { description: string; quantity: string | number; unit_amount_cents: number }[]
  businessName: string
  businessLines: string[]
  taxNumber: string
  payment: string
  clientName: string
  clientLines: string[]
}

export async function buildInvoicePdf(input: InvoicePdfInput) {
  const pdf = await PDFDocument.create()
  const page = pdf.addPage([612, 792])
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const ink = rgb(0.11, 0.1, 0.08)
  const pine = rgb(0.11, 0.26, 0.2)
  const muted = rgb(0.35, 0.32, 0.28)
  let y = 740

  const draw = (text: string, x: number, size = 11, face = font, color = ink) => {
    page.drawText(text, { x, y, size, font: face, color })
  }

  draw(input.businessName || "Invoice", 48, 22, bold, pine)
  y -= 28
  for (const line of input.businessLines.filter(Boolean)) {
    draw(line, 48, 10, font, muted)
    y -= 14
  }
  if (input.taxNumber) {
    draw(`Tax number ${input.taxNumber}`, 48, 10, font, muted)
    y -= 14
  }

  page.drawText(input.number, { x: 400, y: 740, size: 16, font: bold, color: ink })
  page.drawText(input.status.toUpperCase(), { x: 400, y: 720, size: 10, font: bold, color: pine })
  page.drawText(`Issued ${formatDate(input.issueDate)}`, { x: 400, y: 704, size: 10, font, color: muted })
  page.drawText(`Due ${formatDate(input.dueDate)}`, { x: 400, y: 690, size: 10, font, color: muted })

  y -= 18
  draw("Bill to", 48, 10, bold, muted)
  y -= 16
  draw(input.clientName || "—", 48, 13, bold)
  y -= 16
  for (const line of input.clientLines.filter(Boolean)) {
    draw(line, 48, 10, font, muted)
    y -= 14
  }

  y -= 16
  page.drawRectangle({ x: 48, y: y - 6, width: 516, height: 22, color: rgb(0.93, 0.9, 0.85) })
  page.drawText("Description", { x: 56, y: y, size: 10, font: bold, color: ink })
  page.drawText("Qty", { x: 360, y, size: 10, font: bold, color: ink })
  page.drawText("Amount", { x: 470, y, size: 10, font: bold, color: ink })
  y -= 28

  const totals = totalsFromStoredItems(
    input.items.map((item) => ({ quantity: item.quantity, unit_amount_cents: item.unit_amount_cents })),
    input.taxComponents,
  )

  for (const item of input.items) {
    const line = totalsFromStoredItems(
      [{ quantity: item.quantity, unit_amount_cents: item.unit_amount_cents }],
      [],
    )
    const description = item.description.length > 52 ? `${item.description.slice(0, 49)}...` : item.description
    draw(description, 56, 11)
    page.drawText(String(item.quantity), { x: 360, y, size: 11, font, color: ink })
    page.drawText(formatMoney(line.subtotalCents, input.currency), { x: 470, y, size: 11, font, color: ink })
    y -= 20
  }

  y -= 8
  const rows: [string, number][] = [["Subtotal", totals.subtotalCents]]
  for (const tax of totals.taxes) {
    rows.push([componentLabel(tax as TaxComponent), tax.cents])
  }
  rows.push(["Total", totals.totalCents])
  for (const [label, cents] of rows) {
    const face = label === "Total" ? bold : font
    page.drawText(label, { x: 360, y, size: 11, font: face, color: ink })
    page.drawText(formatMoney(cents, input.currency), { x: 470, y, size: 11, font: face, color: ink })
    y -= 18
  }

  if (input.notes) {
    y -= 10
    draw("Notes", 48, 10, bold, muted)
    y -= 16
    for (const line of wrap(input.notes, 80).slice(0, 6)) {
      draw(line, 48, 10)
      y -= 14
    }
  }
  if (input.payment) {
    y -= 8
    draw("How to pay", 48, 10, bold, muted)
    y -= 16
    for (const line of wrap(input.payment, 80).slice(0, 5)) {
      draw(line, 48, 10)
      y -= 14
    }
  }

  return pdf.save()
}

function wrap(text: string, width: number) {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let current = ""
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (next.length > width) {
      if (current) lines.push(current)
      current = word
    } else {
      current = next
    }
  }
  if (current) lines.push(current)
  return lines
}
