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
      emailRedirectTo: `${appUrl()}/auth/callback?next=/app`,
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

export async function requestPasswordReset(_prev: { error?: string; message?: string } | null, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  if (!email.includes("@")) return { error: "Enter the email you signed up with." }

  const supabase = await createClient()
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${appUrl()}/auth/callback?next=/reset-password`,
  })
  // Same answer whether or not the address has an account, so this cannot be used to find accounts.
  return { message: "If that email has an account, a reset link is on its way. Check your inbox." }
}

export async function updatePassword(_prev: { error: string } | null, formData: FormData) {
  const password = String(formData.get("password") ?? "")
  const confirm = String(formData.get("confirm") ?? "")
  if (password.length < 8) return { error: "Use at least 8 characters for the password." }
  if (password !== confirm) return { error: "The two passwords don't match." }

  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return { error: "This reset link has expired. Ask for a new one." }

  const { error } = await supabase.auth.updateUser({ password })
  if (error) return { error: error.message }
  redirect("/app")
}
