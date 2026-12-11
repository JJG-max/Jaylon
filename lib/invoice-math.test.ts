import { describe, expect, it } from "vitest"
import {
  invoiceTotals,
  lineTotalCents,
  parseMoneyToCents,
  parseQuantityHundredths,
  taxCents,
} from "@/lib/invoice-math"
import { percentToPpm, ppmToPercent, resolveTax } from "@/lib/tax"
import { effectiveInvoiceStatus } from "@/lib/format"

describe("invoice money", () => {
  it("parses dollar amounts into cents without floating point drift", () => {
    expect(parseMoneyToCents("10")).toBe(1000)
    expect(parseMoneyToCents("10.5")).toBe(1050)
    expect(parseMoneyToCents("$1,200.50")).toBe(120050)
    expect(parseMoneyToCents("0.1")).toBe(10)
    expect(() => parseMoneyToCents("10.555")).toThrow()
    expect(() => parseMoneyToCents("-1")).toThrow()
  })

  it("prices a fractional quantity in integer cents", () => {
    expect(parseQuantityHundredths("2.5")).toBe(250)
    expect(lineTotalCents(250, 8000)).toBe(20000)
    expect(lineTotalCents(125, 3333)).toBe(4166)
    expect(() => parseQuantityHundredths("0")).toThrow()
  })

  it("rounds each Canadian tax line separately", () => {
    const quebec = resolveTax("gst_qst")
    expect(quebec.ok).toBe(true)
    if (!quebec.ok) return

    const totals = invoiceTotals(
      [{ quantityHundredths: 100, unitAmountCents: 10000 }],
      quebec.components,
    )
    expect(totals.subtotalCents).toBe(10000)
    expect(totals.taxes.map((tax) => tax.cents)).toEqual([500, 998])
    expect(totals.totalCents).toBe(11498)

    const ontario = resolveTax("hst_on")
    if (!ontario.ok) return
    const hst = invoiceTotals(
      [
        { quantityHundredths: 100, unitAmountCents: 200000 },
        { quantityHundredths: 150, unitAmountCents: 4000 },
      ],
      ontario.components,
    )
    expect(hst.subtotalCents).toBe(206000)
    expect(taxCents(206000, 130_000)).toBe(26780)
    expect(hst.totalCents).toBe(232780)
  })

  it("accepts a custom rate with three decimal places", () => {
    expect(percentToPpm("14.975")).toBe(149750)
    expect(percentToPpm("5")).toBe(50000)
    expect(ppmToPercent(99750)).toBe("9.975")
    const custom = resolveTax("custom", "9.975")
    expect(custom.ok).toBe(true)
    if (!custom.ok) return
    expect(invoiceTotals([{ quantityHundredths: 100, unitAmountCents: 333 }], custom.components).taxTotalCents).toBe(
      taxCents(333, 99750),
    )
  })

  it("treats a sent invoice past its due date as overdue", () => {
    expect(effectiveInvoiceStatus("sent", "2026-01-01", "2026-01-02")).toBe("overdue")
    expect(effectiveInvoiceStatus("sent", "2026-01-03", "2026-01-02")).toBe("sent")
    expect(effectiveInvoiceStatus("paid", "2026-01-01", "2026-01-02")).toBe("paid")
    expect(effectiveInvoiceStatus("draft", "2026-01-01", "2026-01-02")).toBe("draft")
  })
})
