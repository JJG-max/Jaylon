import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/session";
import { Empty, PageTitle, StatusPill } from "@/components/ui";

export const instant = false;
export const metadata = { title: "Clients" };

const filters = ["all", "lead", "active", "paid", "overdue"] as const;

export default function ClientsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return (
    <Suspense fallback={<p>Loading clients…</p>}>
      <Clients searchParams={searchParams} />
    </Suspense>
  );
}

async function Clients({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const active = filters.includes(status as (typeof filters)[number]) ? status : "all";
  const { supabase } = await requireUser();
  let query = supabase.from("contacts").select("id, name, email, status, companies(name)").order("name");
  if (active && active !== "all") query = query.eq("status", active);
  const { data } = await query;
  const contacts = data ?? [];

  return (
    <div>
      <PageTitle
        title="Clients"
        action={
          <Link href="/app/clients/new" className="rounded-full bg-copper-deep px-4 py-2 text-sm text-card">
            Add client
          </Link>
        }
      />
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {filters.map((filter) => (
          <Link
            key={filter}
            href={filter === "all" ? "/app/clients" : `/app/clients?status=${filter}`}
            className={`rounded-full px-3 py-1 text-sm capitalize ${active === filter ? "bg-pine text-card" : "bg-card text-ink-soft"}`}
          >
            {filter}
          </Link>
        ))}
      </div>
      {contacts.length === 0 ? (
        <Empty title="No clients in this lane" body="Add a person you might invoice. The free plan includes five." href="/app/clients/new" action="Add a client" />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {contacts.map((contact) => {
            const company = Array.isArray(contact.companies) ? contact.companies[0] : contact.companies;
            return (
              <Link key={contact.id} href={`/app/clients/${contact.id}`} className="rounded-3xl border border-line bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{contact.name}</p>
                    <p className="text-sm text-ink-soft">{company?.name || contact.email || "No company yet"}</p>
                  </div>
                  <StatusPill status={contact.status} />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
