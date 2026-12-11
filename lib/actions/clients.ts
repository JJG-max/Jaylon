"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { friendlyDbError } from "@/lib/errors"
import { requireUser } from "@/lib/session"

const contactSchema = z.object({
  name: z.string().trim().min(1, "Add the client's name").max(120),
  email: z.string().trim().max(160).refine((value) => value === "" || z.string().email().safeParse(value).success, "Enter a valid email or leave it blank"),
  phone: z.string().trim().max(40),
  role: z.string().trim().max(80),
  company: z.string().trim().max(120),
  status: z.enum(["lead", "active", "paid", "overdue"]),
})

async function companyIdFor(name: string, userId: string, supabase: Awaited<ReturnType<typeof requireUser>>["supabase"]) {
  const trimmed = name.trim()
  if (!trimmed) return null
  const { data: existing } = await supabase
    .from("companies")
    .select("id")
    .eq("user_id", userId)
    .ilike("name", trimmed)
    .maybeSingle()
  if (existing?.id) return existing.id as number
  const { data, error } = await supabase
    .from("companies")
    .insert({ user_id: userId, name: trimmed })
    .select("id")
    .single()
  if (error) throw new Error(friendlyDbError(error.message))
  return data.id as number
}

export async function saveContact(_prev: { error: string } | null, formData: FormData) {
  const parsed = contactSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    role: formData.get("role") ?? "",
    company: formData.get("company") ?? "",
    status: formData.get("status") ?? "lead",
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." }

  const { supabase, userId } = await requireUser()
  const id = Number(formData.get("id") ?? "")
  try {
    const companyId = await companyIdFor(parsed.data.company, userId, supabase)
    const row = {
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      role: parsed.data.role,
      status: parsed.data.status,
      company_id: companyId,
      user_id: userId,
    }
    if (Number.isInteger(id) && id > 0) {
      const { error } = await supabase.from("contacts").update(row).eq("id", id)
      if (error) return { error: friendlyDbError(error.message) }
      await supabase.from("activities").insert({
        user_id: userId,
        contact_id: id,
        kind: "status",
        summary: `Updated ${parsed.data.name} (${parsed.data.status}).`,
      })
      revalidatePath(`/app/clients/${id}`)
      redirect(`/app/clients/${id}`)
    }
    const { data, error } = await supabase.from("contacts").insert(row).select("id").single()
    if (error) return { error: friendlyDbError(error.message) }
    await supabase.from("activities").insert({
      user_id: userId,
      contact_id: data.id,
      kind: "status",
      summary: `Added ${parsed.data.name} as a ${parsed.data.status}.`,
    })
    revalidatePath("/app/clients")
    redirect(`/app/clients/${data.id}`)
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not save the client." }
  }
}

export async function addNote(formData: FormData) {
  const contactId = Number(formData.get("contact_id"))
  const body = String(formData.get("body") ?? "").trim()
  const back = `/app/clients/${contactId}`
  if (!Number.isInteger(contactId) || contactId <= 0) redirect("/app/clients")
  if (!body) redirect(`${back}?notice=${encodeURIComponent("Write a note first.")}`)

  const { supabase, userId } = await requireUser()
  const { error } = await supabase.from("notes").insert({ user_id: userId, contact_id: contactId, body })
  if (error) redirect(`${back}?notice=${encodeURIComponent(friendlyDbError(error.message))}`)
  await supabase.from("activities").insert({
    user_id: userId,
    contact_id: contactId,
    kind: "note",
    summary: body.length > 140 ? `${body.slice(0, 137)}...` : body,
  })
  revalidatePath(back)
  redirect(back)
}

export async function scheduleLeadFollowUp(formData: FormData) {
  const contactId = Number(formData.get("contact_id"))
  const scheduledFor = String(formData.get("scheduled_for") ?? "")
  const back = `/app/clients/${contactId}`
  if (!Number.isInteger(contactId) || !/^\d{4}-\d{2}-\d{2}$/.test(scheduledFor)) {
    redirect(`${back}?notice=${encodeURIComponent("Pick a date for the follow-up.")}`)
  }
  const { supabase, userId } = await requireUser()
  const { error } = await supabase.from("follow_ups").insert({
    user_id: userId,
    contact_id: contactId,
    kind: "lead",
    scheduled_for: scheduledFor,
    status: "scheduled",
  })
  if (error) redirect(`${back}?notice=${encodeURIComponent(friendlyDbError(error.message))}`)
  await supabase.from("activities").insert({
    user_id: userId,
    contact_id: contactId,
    kind: "follow_up",
    summary: `Scheduled a lead follow-up for ${scheduledFor}.`,
  })
  revalidatePath("/app/follow-ups")
  revalidatePath(back)
  redirect(`${back}?notice=${encodeURIComponent("Follow-up scheduled. It will not send until you press Send.")}`)
}
