import { NextResponse, type NextRequest } from "next/server"
import type { EmailOtpType } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"
import { appUrl } from "@/lib/supabase/env"

// Only allow same-site relative paths so this route cannot be used as an open redirect.
function safeNext(value: string | null, fallback: string) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback
  return value
}

// Handles the link in Supabase emails (signup confirmation and password reset).
// Supports both the PKCE `code` link and the `token_hash` + `type` link.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const origin = appUrl()
  const next = safeNext(searchParams.get("next"), "/app")
  const code = searchParams.get("code")
  const tokenHash = searchParams.get("token_hash")
  const type = searchParams.get("type") as EmailOtpType | null

  const supabase = await createClient()

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(`${origin}${next}`)
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    if (!error) return NextResponse.redirect(`${origin}${type === "recovery" ? "/reset-password" : next}`)
  }

  return NextResponse.redirect(`${origin}/login?error=link`)
}
