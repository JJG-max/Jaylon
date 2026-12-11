"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { friendlyDbError } from "@/lib/errors"
import { parseMoneyToCents, parseQuantityHundredths } from "@/lib/invoice-math"
import { requireUser } from "@/lib/session"
import { CURRENCIES, resolveTax } from "@/lib/tax"
import { isProPlan } from "@/lib/plans"

const lineSchema = z.object({
  description: z.string().trim().min(1, "Each line needs a description").max(300),
  quantity: z.string().trim(),
  unitAmount: z.string().trim(),
})

const invoiceSchema = z.object({
  id: z.number().int().positive().optional(),
  contactId: z.number().int().positive().nullable(),
  currency: z.enum(CURRENCIES),
  taxCode: z.string(),
  customPercent: z.string().optional(),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose an issue date"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a due date"),
  notes: z.string().max(2000),
  autoRemind: z.boolean(),
  scheduleFollowUp: z.boolean(),
  followUpDate: z.string().optional(),
  markSent: z.boolean(),
  items: z.array(lineSchema).min(1, "Add at least one line").max(40),
})

export async function saveInvoice(input: unknown) {
  const parsed = invoiceSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the invoice." }
  if (parsed.data.dueDate < parsed.data.issueDate) {
    return { error: "The due date has to be on or after the issue date." }
  }

  const tax = resolveTax(parsed.data.taxCode, parsed.data.customPercent)
  if (!tax.ok) return { error: tax.error }

  const { supabase, userId, profile } = await requireUser()
  if (parsed.data.autoRemind && !isProPlan(profile.plan)) {
    return { error: "Automatic reminders are included with Pro." }
  }

  let items
  try {
    items = parsed.data.items.map((item, index) => ({
      user_id: userId,
      position: index,
      description: item.description,
      quantity: parseQuantityHundredths(item.quantity) / 100,
      unit_amount_cents: parseMoneyToCents(item.unitAmount),
    }))
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Check the line items." }
  }

  const fields = {
    contact_id: parsed.data.contactId,
    currency: parsed.data.currency,
    tax_code: tax.code,
    tax_label: tax.label,
    tax_components: tax.components,
    issue_date: parsed.data.issueDate,
    due_date: parsed.data.dueDate,
    notes: parsed.data.notes,
    auto_remind: parsed.data.autoRemind,
  }

  let invoiceId = parsed.data.id
  if (!invoiceId) {
    const { data: number, error: numberError } = await supabase.rpc("allocate_invoice_number")
    if (numberError || typeof number !== "string") {
      return { error: friendlyDbError(numberError?.message ?? "Could not number the invoice.") }
    }
    const { data, error } = await supabase
      .from("invoices")
      .insert({
        ...fields,
        user_id: userId,
        number,
        status: parsed.data.markSent ? "sent" : "draft",
        sent_at: parsed.data.markSent ? new Date().toISOString() : null,
      })
      .select("id")
      .single()
    if (error) return { error: friendlyDbError(error.message) }
    invoiceId = data.id as number
    await supabase.from("activities").insert({
      user_id: userId,
      contact_id: parsed.data.contactId,
      invoice_id: invoiceId,
      kind: "invoice",
      summary: `Created invoice ${number}${parsed.data.markSent ? " and marked it sent" : ""}.`,
    })
  } else {
    const { data: existing, error: existingError } = await supabase
      .from("invoices")
      .select("status, sent_at, number")
      .eq("id", invoiceId)
      .maybeSingle()
    if (existingError || !existing) return { error: "Invoice not found." }
    const nextStatus =
      existing.status === "paid" || existing.status === "overdue"
        ? existing.status
        : parsed.data.markSent
          ? "sent"
          : existing.status
    const { error } = await supabase
      .from("invoices")
      .update({
        ...fields,
        status: nextStatus,
        sent_at: parsed.data.markSent ? (existing.sent_at ?? new Date().toISOString()) : existing.sent_at,
      })
      .eq("id", invoiceId)
    if (error) return { error: friendlyDbError(error.message) }
    await supabase.from("invoice_items").delete().eq("invoice_id", invoiceId)
  }

  const { error: itemError } = await supabase
    .from("invoice_items")
    .insert(items.map((item) => ({ ...item, invoice_id: invoiceId })))
  if (itemError) return { error: friendlyDbError(itemError.message) }

  if (parsed.data.scheduleFollowUp && parsed.data.followUpDate && parsed.data.contactId) {
    const { data: open } = await supabase
      .from("follow_ups")
      .select("id")
      .eq("invoice_id", invoiceId)
      .in("status", ["scheduled", "drafted"])
      .maybeSingle()
    if (!open) {
      await supabase.from("follow_ups").insert({
        user_id: userId,
        contact_id: parsed.data.contactId,
        invoice_id: invoiceId,
        kind: "invoice",
        scheduled_for: parsed.data.followUpDate,
        status: "scheduled",
      })
    }
  }

  revalidatePath("/app")
  revalidatePath("/app/invoices")
  revalidatePath(`/app/invoices/${invoiceId}`)
  redirect(`/app/invoices/${invoiceId}`)
}

async function setInvoiceStatus(id: number, status: "sent" | "paid" | "overdue" | "draft") {
  const { supabase, userId } = await requireUser()
  const patch: Record<string, string | null> = { status }
  if (status === "sent") patch.sent_at = new Date().toISOString()
  if (status === "paid") patch.paid_at = new Date().toISOString()
  if (status === "draft") {
    patch.sent_at = null
    patch.paid_at = null
  }
  const { data, error } = await supabase
    .from("invoices")
    .update(patch)
    .eq("id", id)
    .select("id, number, contact_id")
    .maybeSingle()
  if (error || !data) return { error: friendlyDbError(error?.message ?? "Invoice not found.") }

  if (status === "paid") {
    await supabase
      .from("follow_ups")
      .update({ status: "skipped" })
      .eq("invoice_id", id)
      .in("status", ["scheduled", "drafted"])
  }

  await supabase.from("activities").insert({
    user_id: userId,
    contact_id: data.contact_id,
    invoice_id: id,
    kind: "invoice",
    summary: `Marked ${data.number} as ${status}.`,
  })
  revalidatePath("/app")
  revalidatePath("/app/invoices")
  revalidatePath(`/app/invoices/${id}`)
  return { error: "" }
}

export async function markInvoiceSent(formData: FormData) {
  const id = Number(formData.get("id"))
  if (!Number.isInteger(id)) return
  await setInvoiceStatus(id, "sent")
}

export async function markInvoicePaid(formData: FormData) {
  const id = Number(formData.get("id"))
  if (!Number.isInteger(id)) return
  await setInvoiceStatus(id, "paid")
}

export async function markInvoiceOverdue(formData: FormData) {
  const id = Number(formData.get("id"))
  if (!Number.isInteger(id)) return
  await setInvoiceStatus(id, "overdue")
}

export async function deleteDraftInvoice(formData: FormData) {
  const id = Number(formData.get("id"))
  if (!Number.isInteger(id)) return
  const { supabase } = await requireUser()
  const { error } = await supabase.from("invoices").delete().eq("id", id).eq("status", "draft")
  if (error) return
  revalidatePath("/app/invoices")
  redirect("/app/invoices")
}
