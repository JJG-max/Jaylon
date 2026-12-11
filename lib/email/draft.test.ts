import { describe, expect, it } from "vitest"
import { templateFollowUp } from "@/lib/email/draft"

describe("follow-up templates", () => {
  it("names the invoice, amount, and link", () => {
    const draft = templateFollowUp({
      kind: "invoice",
      clientName: "Priya Shah",
      businessName: "Northwind Studio",
      senderName: "Avery Chen",
      invoiceNumber: "DN-1001",
      dueDate: "2026-12-20",
      totalCents: 271200,
      currency: "CAD",
      invoiceUrl: "https://example.com/i/abc",
    })
    expect(draft.subject).toContain("DN-1001")
    expect(draft.body).toContain("Priya")
    expect(draft.body).toContain("https://example.com/i/abc")
    expect(draft.body).toContain("Avery Chen")
  })

  it("writes a lead note without an invoice number", () => {
    const draft = templateFollowUp({
      kind: "lead",
      clientName: "Jordan Hale",
      businessName: "Northwind Studio",
      senderName: "Avery Chen",
    })
    expect(draft.subject).toContain("Northwind Studio")
    expect(draft.body).toContain("Jordan")
    expect(draft.body).not.toContain("invoice")
  })
})
