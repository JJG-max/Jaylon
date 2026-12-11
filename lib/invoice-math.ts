import { readTaxComponents, type TaxComponent } from "@/lib/tax"

export function parseMoneyToCents(input: string): number {
  const cleaned = input.trim().replace(/[$,\s]/g, "")
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error("Enter an amount like 120 or 120.50")
  }
  const [dollars, cents = ""] = cleaned.split(".")
  return Number(dollars) * 100 + Number(cents.padEnd(2, "0"))
}

export function parseQuantityHundredths(input: string): number {
  const cleaned = input.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error("Enter a quantity like 1 or 1.5")
  }
  const [whole, fraction = ""] = cleaned.split(".")
  const hundredths = Number(whole) * 100 + Number(fraction.padEnd(2, "0"))
  if (hundredths <= 0) {
    throw new Error("Quantity must be greater than zero")
  }
  return hundredths
}

export function quantityToHundredths(value: string | number): number {
  const text = String(value)
  const [whole, fraction = ""] = text.split(".")
  const digits = fraction.replace(/\D/g, "").slice(0, 2)
  return Number(whole) * 100 + Number(digits.padEnd(2, "0"))
}

export function lineTotalCents(quantityHundredths: number, unitAmountCents: number): number {
  if (!Number.isInteger(quantityHundredths) || quantityHundredths <= 0) {
    throw new Error("Quantity must be greater than zero")
  }
  if (!Number.isInteger(unitAmountCents) || unitAmountCents < 0) {
    throw new Error("Price cannot be negative")
  }
  return Math.round((quantityHundredths * unitAmountCents) / 100)
}

export function taxCents(subtotalCents: number, ppm: number): number {
  if (!Number.isInteger(subtotalCents) || subtotalCents < 0) {
    throw new Error("Subtotal cannot be negative")
  }
  if (!Number.isInteger(ppm) || ppm < 0) {
    throw new Error("Tax rate cannot be negative")
  }
  return Math.round((subtotalCents * ppm) / 1_000_000)
}

export type LineInput = {
  quantityHundredths: number
  unitAmountCents: number
}

export type TaxLine = TaxComponent & { cents: number }

export function invoiceTotals(items: LineInput[], components: TaxComponent[]) {
  const subtotalCents = items.reduce(
    (sum, item) => sum + lineTotalCents(item.quantityHundredths, item.unitAmountCents),
    0,
  )
  const taxes: TaxLine[] = components.map((component) => ({
    ...component,
    cents: taxCents(subtotalCents, component.ppm),
  }))
  const taxTotalCents = taxes.reduce((sum, tax) => sum + tax.cents, 0)
  return {
    subtotalCents,
    taxes,
    taxTotalCents,
    totalCents: subtotalCents + taxTotalCents,
  }
}

export function totalsFromStoredItems(
  items: { quantity: string | number; unit_amount_cents: number }[],
  taxComponents: unknown,
) {
  return invoiceTotals(
    items.map((item) => ({
      quantityHundredths: quantityToHundredths(item.quantity),
      unitAmountCents: item.unit_amount_cents,
    })),
    readTaxComponents(taxComponents),
  )
}
