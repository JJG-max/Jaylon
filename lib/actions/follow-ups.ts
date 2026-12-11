"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { draftFollowUp } from "@/lib/email/draft"
import { sendTransactionalEmail } from "@/lib/email/send"
import { appUrl } from "@/lib/supabase/env"
import { totalsFromStoredItems } from "@/lib/invoice-math"
import { isProPlan } from "@/lib/plans"
import { requireUser } from "@/lib/session"
import { deliverDueReminders } from "@/lib/reminders"

function notice(message: string): never {
  redirect(`/app/follow-ups?notice=${encodeURIComponent(message)}`)
}

type FollowContext = {
  id: number
  user_id: string
  contact_id: number | null
  invoice_id: number | null
  kind: "invoice" | "lead"
  subject: string
  body: string
  status: string
  contacts: { name: string; email: string } | null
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
}

function one<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}

async function loadFollowUp(id: number): Promise<{ error: string } | { supabase: Awaited<ReturnType<typeof requireUser>>["supabase"]; profile: Awaited<ReturnType<typeof requireUser>>["profile"]; row: FollowContext }> {
  const { supabase, profile } = await requireUser()
  const { data, error } = await supabase
    .from("follow_ups")
    .select(
      "id, user_id, contact_id, invoice_id, kind, subject, body, status, contacts(name, email), invoices(number, status, currency, due_date, public_token, auto_remind, tax_components, invoice_items(quantity, unit_amount_cents))",
    )
    .eq("id", id)
    .maybeSingle()
  if (error || !data) return { error: "Follow-up not found." }
  const row = data as unknown as FollowContext
  row.contacts = one(row.contacts as unknown as FollowContext["contacts"])
  row.invoices = one(row.invoices as unknown as FollowContext["invoices"])
  return { supabase, profile, row }
}

function draftInput(row: FollowContext, profile: { full_name: string; business_name: string }) {
  const invoice = row.invoices
  const totals = invoice
    ? totalsFromStoredItems(invoice.invoice_items ?? [], invoice.tax_components)
    : null
  return {
    kind: row.kind,
    clientName: row.contacts?.name || "there",
    businessName: profile.business_name,
    senderName: profile.full_name,
    invoiceNumber: invoice?.number,
    dueDate: invoice?.due_date,
    currency: invoice?.currency,
    totalCents: totals?.totalCents,
    invoiceUrl: invoice ? `${appUrl()}/i/${invoice.public_token}` : undefined,
    allowAi: false,
  }
}

export async function writeFollowUpDraft(formData: FormData) {
  const id = Number(formData.get("id"))
  const loaded = await loadFollowUp(id)
  if ("error" in loaded) return
  const { supabase, profile, row } = loaded
  if (row.status === "sent") return
  const draft = await draftFollowUp({ ...draftInput(row, profile), allowAi: isProPlan(profile.plan) })
  await supabase
    .from("follow_ups")
    .update({ subject: draft.subject, body: draft.body, status: "drafted" })
    .eq("id", id)
  revalidatePath("/app/follow-ups")
  notice(draft.note ?? "Draft is ready. Edit it if you want, then press Send.")
}

export async function sendFollowUp(formData: FormData) {
  const id = Number(formData.get("id"))
  const subject = String(formData.get("subject") ?? "").trim()
  const body = String(formData.get("body") ?? "").trim()
  if (!subject || !body) notice("Add a subject and a message before sending.")
  const loaded = await loadFollowUp(id)
  if ("error" in loaded) return
  const { supabase, profile, row } = loaded
  if (row.status === "sent" || row.status === "skipped") return
  const to = row.contacts?.email ?? ""
  await supabase.from("follow_ups").update({ subject, body, status: "drafted" }).eq("id", id)

  const sent = await sendTransactionalEmail({ to, subject, text: body })
  if (!sent.ok) {
    revalidatePath("/app/follow-ups")
    notice(sent.error)
  }
  await supabase
    .from("follow_ups")
    .update({ status: "sent", sent_at: new Date().toISOString(), subject, body })
    .eq("id", id)
  await supabase.from("activities").insert({
    user_id: profile.id,
    contact_id: row.contact_id,
    invoice_id: row.invoice_id,
    kind: "email",
    summary: `Sent “${subject}” to ${to}.`,
  })
  revalidatePath("/app/follow-ups")
  revalidatePath("/app")
  notice(`Sent to ${to}.`)
}

export async function skipFollowUp(formData: FormData) {
  const id = Number(formData.get("id"))
  const { supabase } = await requireUser()
  await supabase.from("follow_ups").update({ status: "skipped" }).eq("id", id).in("status", ["scheduled", "drafted"])
  revalidatePath("/app/follow-ups")
}

export async function sendDueAutoReminders() {
  const { profile } = await requireUser()
  if (!isProPlan(profile.plan)) notice("Automatic reminders are included with Pro.")
  const result = await deliverDueReminders(profile.id)
  revalidatePath("/app/follow-ups")
  notice(result.note)
}
