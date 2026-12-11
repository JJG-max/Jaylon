"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/lib/actions/auth";
import { FREE_CLIENT_LIMIT, FREE_INVOICE_LIMIT, isProPlan } from "@/lib/plans";
import type { Profile } from "@/lib/types";
import { Logo } from "@/components/logo";

const links = [
  { href: "/app", label: "Dashboard" },
  { href: "/app/clients", label: "Clients" },
  { href: "/app/invoices", label: "Invoices" },
  { href: "/app/follow-ups", label: "Follow-ups" },
  { href: "/app/settings", label: "Settings" },
];

export function AppShell({
  profile,
  usage,
  children,
}: {
  profile: Profile;
  usage: { clients: number; invoices: number };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const pro = isProPlan(profile.plan);
  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-white/10 bg-pine text-card md:min-h-screen md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-4 py-4 md:block md:px-5 md:py-6">
          <Logo light href="/app" />
          <p className="mt-3 hidden text-sm text-card/70 md:block">{profile.business_name || "Your studio"}</p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:px-3 md:pb-0">
          {links.map((link) => {
            const active = pathname === link.href || (link.href !== "/app" && pathname.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-3 py-2 text-sm whitespace-nowrap md:rounded-xl ${active ? "bg-card text-pine" : "text-card/80 hover:bg-white/10"}`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="hidden px-5 py-6 md:block">
          <p className="text-xs uppercase tracking-[0.14em] text-card/50">{pro ? "Pro" : "Free"}</p>
          {!pro ? (
            <p className="mt-2 text-sm text-card/80">
              {usage.clients}/{FREE_CLIENT_LIMIT} clients
              <br />
              {usage.invoices}/{FREE_INVOICE_LIMIT} invoices
            </p>
          ) : (
            <p className="mt-2 text-sm text-card/80">Unlimited clients and invoices.</p>
          )}
          <Link href="/app/invoices/new" className="mt-4 inline-flex rounded-full bg-copper px-4 py-2 text-sm font-medium text-card">
            New invoice
          </Link>
          <form action={signOut} className="mt-6">
            <button type="submit" className="text-sm text-card/70 underline-offset-2 hover:underline">
              Log out
            </button>
          </form>
        </div>
      </aside>
      <div className="px-4 py-6 md:px-8 md:py-8">
        <div className="mb-4 flex items-center justify-between md:hidden">
          <Link href="/app/invoices/new" className="rounded-full bg-copper-deep px-3 py-1.5 text-sm text-card">
            New invoice
          </Link>
          <form action={signOut}>
            <button type="submit" className="text-sm text-ink-soft">
              Log out
            </button>
          </form>
        </div>
        {children}
      </div>
    </div>
  );
}
