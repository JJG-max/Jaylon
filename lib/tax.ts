export type TaxComponent = {
  label: string
  ppm: number
}

export type TaxPreset = {
  code: string
  label: string
  hint: string
  components: TaxComponent[]
}

/** Rates are parts per million of the pre-tax amount. 5% = 50_000 ppm. */
export const TAX_PRESETS: TaxPreset[] = [
  {
    code: "none",
    label: "No tax",
    hint: "Nothing added on top of the subtotal",
    components: [],
  },
  {
    code: "gst",
    label: "GST 5%",
    hint: "Alberta, Northwest Territories, Nunavut, and Yukon",
    components: [{ label: "GST", ppm: 50_000 }],
  },
  {
    code: "hst_on",
    label: "HST 13% (Ontario)",
    hint: "Ontario",
    components: [{ label: "HST", ppm: 130_000 }],
  },
  {
    code: "hst_ns",
    label: "HST 14% (Nova Scotia)",
    hint: "Nova Scotia",
    components: [{ label: "HST", ppm: 140_000 }],
  },
  {
    code: "hst_15",
    label: "HST 15% (NB, NL, PE)",
    hint: "New Brunswick, Newfoundland and Labrador, and Prince Edward Island",
    components: [{ label: "HST", ppm: 150_000 }],
  },
  {
    code: "gst_pst_bc",
    label: "GST + PST 12% (British Columbia)",
    hint: "Shown as two tax lines",
    components: [
      { label: "GST", ppm: 50_000 },
      { label: "PST", ppm: 70_000 },
    ],
  },
  {
    code: "gst_pst_sk",
    label: "GST + PST 11% (Saskatchewan)",
    hint: "Shown as two tax lines",
    components: [
      { label: "GST", ppm: 50_000 },
      { label: "PST", ppm: 60_000 },
    ],
  },
  {
    code: "gst_rst_mb",
    label: "GST + RST 12% (Manitoba)",
    hint: "Shown as two tax lines",
    components: [
      { label: "GST", ppm: 50_000 },
      { label: "RST", ppm: 70_000 },
    ],
  },
  {
    code: "gst_qst",
    label: "GST + QST 14.975% (Quebec)",
    hint: "QST is calculated on the pre-tax amount, not on top of GST",
    components: [
      { label: "GST", ppm: 50_000 },
      { label: "QST", ppm: 99_750 },
    ],
  },
  {
    code: "custom",
    label: "Custom rate",
    hint: "Type a percent, up to three decimals",
    components: [],
  },
]

export const CURRENCIES = ["CAD", "USD", "EUR", "GBP"] as const
export type Currency = (typeof CURRENCIES)[number]

export const PROVINCES: { code: string; name: string }[] = [
  { code: "AB", name: "Alberta" },
  { code: "BC", name: "British Columbia" },
  { code: "MB", name: "Manitoba" },
  { code: "NB", name: "New Brunswick" },
  { code: "NL", name: "Newfoundland and Labrador" },
  { code: "NS", name: "Nova Scotia" },
  { code: "NT", name: "Northwest Territories" },
  { code: "NU", name: "Nunavut" },
  { code: "ON", name: "Ontario" },
  { code: "PE", name: "Prince Edward Island" },
  { code: "QC", name: "Quebec" },
  { code: "SK", name: "Saskatchewan" },
  { code: "YT", name: "Yukon" },
]

export function ppmToPercent(ppm: number): string {
  return (ppm / 10_000).toLocaleString("en-CA", { maximumFractionDigits: 3 })
}

export function percentToPpm(input: string): number {
  const cleaned = input.trim()
  if (!/^\d+(\.\d{1,3})?$/.test(cleaned)) {
    throw new Error("Enter a tax percent like 13 or 14.975")
  }
  const [whole, fraction = ""] = cleaned.split(".")
  const milli = fraction.padEnd(3, "0").slice(0, 3)
  const ppm = Number(whole) * 10_000 + Number(milli) * 10
  if (ppm > 300_000) {
    throw new Error("Enter a tax percent of 30 or less")
  }
  return ppm
}

export function componentLabel(component: TaxComponent): string {
  return `${component.label} (${ppmToPercent(component.ppm)}%)`
}

export function resolveTax(
  code: string,
  customPercent?: string,
):
  | { ok: true; code: string; label: string; components: TaxComponent[] }
  | { ok: false; error: string } {
  if (code === "custom") {
    try {
      const ppm = percentToPpm(customPercent ?? "")
      return {
        ok: true,
        code,
        label: ppm === 0 ? "No tax" : `Tax (${ppmToPercent(ppm)}%)`,
        components: ppm === 0 ? [] : [{ label: "Tax", ppm }],
      }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Enter a tax percent",
      }
    }
  }

  const preset = TAX_PRESETS.find((item) => item.code === code)
  if (!preset || preset.code === "custom") {
    return { ok: false, error: "Choose a tax rate" }
  }

  return {
    ok: true,
    code: preset.code,
    label: preset.label,
    components: preset.components.map((component) => ({ ...component })),
  }
}

export function readTaxComponents(value: unknown): TaxComponent[] {
  if (!Array.isArray(value)) return []
  const components: TaxComponent[] = []
  for (const item of value) {
    if (!item || typeof item !== "object") continue
    const label = (item as { label?: unknown }).label
    const ppm = (item as { ppm?: unknown }).ppm
    if (typeof label !== "string" || !Number.isInteger(ppm) || (ppm as number) < 0) continue
    components.push({ label, ppm: ppm as number })
  }
  return components
}
