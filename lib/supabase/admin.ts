import "server-only"
import { createClient } from "@supabase/supabase-js"
import { supabaseSecretKey, supabaseUrl } from "@/lib/supabase/env"

export function createAdminClient() {
  return createClient(supabaseUrl(), supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
