"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { appUrl } from "@/lib/supabase/env"

export async function signIn(_prev: { error: string } | null, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const password = String(formData.get("password") ?? "")
  if (!email || !password) return { error: "Enter your email and password." }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) return { error: "That email and password don't match." }
  redirect("/app")
}

export async function signUp(_prev: { error: string } | null, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const password = String(formData.get("password") ?? "")
  const fullName = String(formData.get("full_name") ?? "").trim()
  const businessName = String(formData.get("business_name") ?? "").trim()

  if (!email.includes("@")) return { error: "Enter a real email address." }
  if (password.length < 8) return { error: "Use at least 8 characters for the password." }
  if (!fullName) return { error: "Add your name so invoices can be signed." }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, business_name: businessName },
      emailRedirectTo: `${appUrl()}/login`,
    },
  })
  if (error) {
    if (error.message.toLowerCase().includes("already")) {
      return { error: "An account with that email already exists. Try logging in." }
    }
    return { error: error.message }
  }
  if (!data.session) {
    return {
      error: "Check your email to confirm the account, then log in. For local development, turn off email confirmations in Supabase.",
    }
  }
  redirect("/app")
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/")
}
