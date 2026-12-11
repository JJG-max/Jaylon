import "server-only"
import { cache } from "react"
import { io } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import type { Profile } from "@/lib/types"

export const requireUser = cache(async () => {
  await io()
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  if (error || !data?.claims?.sub) redirect("/login")

  const userId = data.claims.sub
  const email = typeof data.claims.email === "string" ? data.claims.email : ""
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle()

  if (profileError || !profile) redirect("/login")

  return {
    supabase,
    userId,
    email,
    profile: profile as Profile,
  }
})

export async function usageCounts(
  supabase: Awaited<ReturnType<typeof createClient>>,
) {
  const [clients, invoices] = await Promise.all([
    supabase.from("contacts").select("id", { count: "exact", head: true }),
    supabase.from("invoices").select("id", { count: "exact", head: true }),
  ])
  return {
    clients: clients.count ?? 0,
    invoices: invoices.count ?? 0,
  }
}
