import "server-only"
import { createAdminClient } from "@/lib/supabase/admin"
import { requireUser } from "@/lib/session"
import type { Profile } from "@/lib/types"

type Item = { description: string; quantity: string | number; unit_amount_cents: number; position: number }
type ContactJoin = { name: string; email: string; role: string; companies: { name: string } | { name: string }[] | null } | null

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}

export type LoadedInvoice = {
  id: number
  number: string
  status: string
  currency: string
  issueDate: string
  dueDate: string
  notes: string
  taxCode: string
  taxComponents: unknown
  publicToken: string
  autoRemind: boolean
  contactId: number | null
  items: Item[]
  clientName: string
  clientEmail: string
  clientLines: string[]
  businessName: string
  businessLines: string[]
  taxNumber: string
  payment: string
  profile: Pick<Profile, "full_name" | "business_name" | "address_line" | "city" | "province" | "postal_code" | "country" | "phone" | "email" | "tax_number" | "payment_instructions" | "timezone" | "plan" | "default_currency" | "default_tax_code">
}

const invoiceSelect =
  "id, number, status, currency, issue_date, due_date, notes, tax_code, tax_components, public_token, auto_remind, contact_id, user_id, invoice_items(description, quantity, unit_amount_cents, position), contacts(name, email, role, companies(name))"

function shape(row: Record<string, unknown>, profile: LoadedInvoice["profile"]): LoadedInvoice {
  const contact = one(row.contacts as ContactJoin)
  const company = one(contact?.companies ?? null)
  const items = ((row.invoice_items as Item[]) ?? []).slice().sort((a, b) => a.position - b.position)
  const place = [profile.city, profile.province, profile.postal_code].filter(Boolean).join(", ")
  return {
    id: row.id as number,
    number: row.number as string,
    status: row.status as string,
    currency: row.currency as string,
    issueDate: row.issue_date as string,
    dueDate: row.due_date as string,
    notes: (row.notes as string) ?? "",
    taxCode: row.tax_code as string,
    taxComponents: row.tax_components,
    publicToken: row.public_token as string,
    autoRemind: Boolean(row.auto_remind),
    contactId: (row.contact_id as number | null) ?? null,
    items,
    clientName: contact?.name ?? "",
    clientEmail: contact?.email ?? "",
    clientLines: [company?.name ?? "", contact?.role ?? "", contact?.email ?? ""].filter(Boolean),
    businessName: profile.business_name || profile.full_name,
    businessLines: [profile.address_line, place, profile.country, profile.email, profile.phone].filter(Boolean),
    taxNumber: profile.tax_number,
    payment: profile.payment_instructions,
    profile,
  }
}

export async function loadOwnedInvoice(id: number) {
  const { supabase, profile } = await requireUser()
  const { data } = await supabase.from("invoices").select(invoiceSelect).eq("id", id).maybeSingle()
  if (!data) return null
  return shape(data as unknown as Record<string, unknown>, profile)
}

export async function loadPublicInvoice(token: string) {
  const admin = createAdminClient()
  const { data } = await admin
    .from("invoices")
    .select(invoiceSelect)
    .eq("public_token", token)
    .neq("status", "draft")
    .maybeSingle()
  if (!data) return null
  const row = data as unknown as Record<string, unknown>
  const { data: profile } = await admin
    .from("profiles")
    .select("full_name, business_name, address_line, city, province, postal_code, country, phone, email, tax_number, payment_instructions, timezone, plan, default_currency, default_tax_code")
    .eq("id", row.user_id as string)
    .single()
  if (!profile) return null
  return shape(row, profile as LoadedInvoice["profile"])
}
