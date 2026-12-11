import "server-only"
import { draftFollowUp } from "@/lib/email/draft"
import { sendTransactionalEmail } from "@/lib/email/send"
import { friendlyDbError } from "@/lib/errors"
import { businessToday } from "@/lib/format"
import { totalsFromStoredItems } from "@/lib/invoice-math"
import { isProPlan } from "@/lib/plans"
import { hasSecret } from "@/lib/secret"
import { createAdminClient } from "@/lib/supabase/admin"
import { appUrl } from "@/lib/supabase/env"

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}

export function cronAuthorized(header: string | null) {
  const secret = process.env.CRON_SECRET
  if (!secret || !header) return false
  const match = header.match(/^Bearer\s+(.+)$/)
  if (!match) return false
  return hasSecret(match[1], secret)
}

export async function deliverDueReminders(userId?: string) {
  const admin = createAdminClient()
  const today = businessToday("America/Toronto")
  let query = admin
    .from("follow_ups")
    .select(
      "id, user_id, contact_id, invoice_id, kind, subject, body, status, contacts(name, email), invoices(number, status, currency, due_date, public_token, auto_remind, tax_components, invoice_items(quantity, unit_amount_cents)), profiles(plan, full_name, business_name)",
    )
    .lte("scheduled_for", today)
    .in("status", ["scheduled", "drafted"])
    .eq("kind", "invoice")
  if (userId) query = query.eq("user_id", userId)

  const { data, error } = await query
  if (error || !data) return { sent: 0, note: friendlyDbError(error?.message ?? "Could not load reminders.") }

  let sent = 0
  let skipped = 0
  for (const raw of data) {
    const row = raw as unknown as {
      id: number
      user_id: string
      contact_id: number | null
      invoice_id: number | null
      subject: string
      body: string
      contacts: { name: string; email: string } | { name: string; email: string }[] | null
      invoices: {
        number: string
        status: string
        currency: string
        due_date: string
        public_token: string
        auto_remind: boolean
        tax_components: unknown
        invoice_items: { quantity: string | number; unit_amount_cents: number }[]
      } | null
      profiles: { plan: string; full_name: string; business_name: string } | null
    }
    const contact = one(row.contacts)
    const invoice = one(row.invoices)
    const owner = one(row.profiles)
    if (!invoice?.auto_remind || !owner || !isProPlan(owner.plan)) continue
    if (invoice.status === "paid" || invoice.status === "draft") continue
    if (!contact?.email) {
      skipped += 1
      continue
    }
    const totals = totalsFromStoredItems(invoice.invoice_items ?? [], invoice.tax_components)
    const draft = row.body.trim()
      ? { subject: row.subject, body: row.body }
      : await draftFollowUp({
          kind: "invoice",
          allowAi: false,
          clientName: contact.name,
          businessName: owner.business_name,
          senderName: owner.full_name,
          invoiceNumber: invoice.number,
          dueDate: invoice.due_date,
          currency: invoice.currency,
          totalCents: totals.totalCents,
          invoiceUrl: `${appUrl()}/i/${invoice.public_token}`,
        })
    const result = await sendTransactionalEmail({ to: contact.email, subject: draft.subject, text: draft.body })
    if (!result.ok) {
      skipped += 1
      continue
    }
    await admin
      .from("follow_ups")
      .update({ status: "sent", sent_at: new Date().toISOString(), subject: draft.subject, body: draft.body })
      .eq("id", row.id)
      .in("status", ["scheduled", "drafted"])
    await admin.from("activities").insert({
      user_id: row.user_id,
      contact_id: row.contact_id,
      invoice_id: row.invoice_id,
      kind: "email",
      summary: `Automatic reminder sent: ${draft.subject}`,
    })
    sent += 1
  }

  return {
    sent,
    note: skipped
      ? `${sent} sent. ${skipped} skipped because an email address or the email provider is missing.`
      : sent
        ? `${sent} reminder${sent === 1 ? "" : "s"} sent.`
        : "No opted-in reminders are due.",
  }
}
