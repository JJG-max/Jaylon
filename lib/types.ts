export type ClientStatus = "lead" | "active" | "paid" | "overdue"
export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue"
export type FollowUpStatus = "scheduled" | "drafted" | "sent" | "skipped"

export type Profile = {
  id: string
  email: string
  full_name: string
  business_name: string
  address_line: string
  city: string
  province: string
  postal_code: string
  country: string
  phone: string
  website: string
  tax_number: string
  default_tax_code: string
  default_tax_ppm: number
  default_currency: string
  payment_instructions: string
  timezone: string
  plan: "free" | "pro"
  subscription_status: string
  stripe_customer_id: string | null
  stripe_subscription_id: string | null
  next_invoice_number: number
}

export type ContactRow = {
  id: number
  user_id: string
  company_id: number | null
  name: string
  email: string
  phone: string
  role: string
  status: ClientStatus
  created_at: string
  companies: { id: number; name: string } | null
}

export type InvoiceItemRow = {
  id?: number
  description: string
  quantity: string | number
  unit_amount_cents: number
  position: number
}
