import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Logo } from "@/components/logo";
import { requireUser, usageCounts } from "@/lib/session";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export const instant = false;

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<WorkspaceFallback />}>
      <Authed>{children}</Authed>
    </Suspense>
  );
}

function WorkspaceFallback() {
  return (
    <div className="p-8">
      <Logo />
      <p className="mt-6 text-ink-soft">Opening your studio…</p>
    </div>
  );
}

async function Authed({ children }: { children: React.ReactNode }) {
  if (!hasSupabaseEnv()) redirect("/setup");
  const { supabase, profile } = await requireUser();
  const usage = await usageCounts(supabase);
  return (
    <AppShell profile={profile} usage={usage}>
      <Suspense fallback={<p className="text-ink-soft">Loading…</p>}>{children}</Suspense>
    </AppShell>
  );
}
