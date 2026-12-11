"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { CURRENCIES, PROVINCES, percentToPpm, resolveTax } from "@/lib/tax"
import { friendlyDbError } from "@/lib/errors"
import { requireUser } from "@/lib/session"

const settingsSchema = z.object({
  full_name: z.string().trim().min(1, "Add your name").max(120),
  business_name: z.string().trim().max(120),
  address_line: z.string().trim().max(160),
  city: z.string().trim().max(80),
  province: z.string().trim().max(40),
  postal_code: z.string().trim().max(20),
  country: z.string().trim().max(80),
  phone: z.string().trim().max(40),
  website: z.string().trim().max(160),
  tax_number: z.string().trim().max(40),
  default_tax_code: z.string().trim(),
  custom_percent: z.string().trim().optional(),
  default_currency: z.enum(CURRENCIES),
  payment_instructions: z.string().trim().max(800),
  timezone: z.string().trim().min(1).max(80),
})

export async function saveSettings(_prev: { error: string; saved?: boolean } | null, formData: FormData) {
  const parsed = settingsSchema.safeParse({
    full_name: formData.get("full_name"),
    business_name: formData.get("business_name") ?? "",
    address_line: formData.get("address_line") ?? "",
    city: formData.get("city") ?? "",
    province: formData.get("province") ?? "ON",
    postal_code: formData.get("postal_code") ?? "",
    country: formData.get("country") ?? "Canada",
    phone: formData.get("phone") ?? "",
    website: formData.get("website") ?? "",
    tax_number: formData.get("tax_number") ?? "",
    default_tax_code: formData.get("default_tax_code") ?? "hst_on",
    custom_percent: String(formData.get("custom_percent") ?? ""),
    default_currency: formData.get("default_currency") ?? "CAD",
    payment_instructions: formData.get("payment_instructions") ?? "",
    timezone: formData.get("timezone") ?? "America/Toronto",
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." }
  if (parsed.data.province && !PROVINCES.some((item) => item.code === parsed.data.province) && parsed.data.country === "Canada") {
    return { error: "Choose a province or territory." }
  }

  let taxPpm = 130_000
  if (parsed.data.default_tax_code === "custom") {
    try {
      taxPpm = percentToPpm(parsed.data.custom_percent || "0")
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Enter a tax percent." }
    }
  } else {
    const tax = resolveTax(parsed.data.default_tax_code)
    if (!tax.ok) return { error: tax.error }
    taxPpm = tax.components.reduce((sum, component) => sum + component.ppm, 0)
  }

  const { supabase, userId } = await requireUser()
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      business_name: parsed.data.business_name,
      address_line: parsed.data.address_line,
      city: parsed.data.city,
      province: parsed.data.province,
      postal_code: parsed.data.postal_code,
      country: parsed.data.country,
      phone: parsed.data.phone,
      website: parsed.data.website,
      tax_number: parsed.data.tax_number,
      default_tax_code: parsed.data.default_tax_code,
      default_tax_ppm: taxPpm,
      default_currency: parsed.data.default_currency,
      payment_instructions: parsed.data.payment_instructions,
      timezone: parsed.data.timezone,
    })
    .eq("id", userId)
  if (error) return { error: friendlyDbError(error.message) }
  revalidatePath("/app/settings")
  return { error: "", saved: true }
}
