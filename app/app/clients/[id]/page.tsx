import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { addNote, scheduleLeadFollowUp } from "@/lib/actions/clients";
import { formatDate } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { ContactForm } from "@/components/contact-form";
import { Button, Notice, PageTitle, StatusPill, fieldClass } from "@/components/ui";

export const instant = false;

export default function ClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  return (
    <Suspense fallback={<p>Loading client…</p>}>
      <Client params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Client({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const { id } = await params;
  const { notice } = await searchParams;
  const contactId = Number(id);
  if (!Number.isInteger(contactId)) notFound();
  const { supabase } = await requireUser();
  const { data: contact } = await supabase
    .from("contacts")
    .select("id, name, email, phone, role, status, companies(name)")
    .eq("id", contactId)
    .maybeSingle();
  if (!contact) notFound();
  const [{ data: notes }, { data: activity }, { data: invoices }] = await Promise.all([
    supabase.from("notes").select("id, body, created_at").eq("contact_id", contactId).order("created_at", { ascending: false }),
    supabase.from("activities").select("id, summary, created_at").eq("contact_id", contactId).order("created_at", { ascending: false }).limit(12),
    supabase.from("invoices").select("id, number, status").eq("contact_id", contactId).order("id", { ascending: false }),
  ]);
  const company = Array.isArray(contact.companies) ? contact.companies[0] : contact.companies;

  return (
    <div className="space-y-8">
      <PageTitle
        eyebrow="Client"
        title={contact.name}
        action={<StatusPill status={contact.status} />}
      />
      <Notice message={notice} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <ContactForm
            initial={{
              id: contact.id,
              name: contact.name,
              email: contact.email,
              phone: contact.phone,
              role: contact.role,
              company: company?.name ?? "",
              status: contact.status,
            }}
          />
          <section>
            <h2 className="font-serif text-2xl">Notes</h2>
            <form action={addNote} className="mt-3 space-y-2">
              <input type="hidden" name="contact_id" value={contact.id} />
              <textarea name="body" className={`${fieldClass} min-h-24`} placeholder="What did you talk about?" />
              <Button>Add note</Button>
            </form>
            <ul className="mt-4 space-y-2">
              {(notes ?? []).map((note) => (
                <li key={note.id} className="rounded-2xl border border-line bg-card px-4 py-3 text-sm">
                  <p className="whitespace-pre-wrap">{note.body}</p>
                  <p className="mt-1 text-xs text-ink-soft">{formatDate(note.created_at.slice(0, 10))}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <aside className="space-y-4">
          <section className="rounded-3xl border border-line bg-card p-4">
            <h2 className="font-medium">Invoices</h2>
            <ul className="mt-2 space-y-2 text-sm">
              {(invoices ?? []).map((invoice) => (
                <li key={invoice.id}>
                  <Link href={`/app/invoices/${invoice.id}`} className="flex justify-between">
                    <span>{invoice.number}</span>
                    <StatusPill status={invoice.status} />
                  </Link>
                </li>
              ))}
              {(invoices ?? []).length === 0 ? <li className="text-ink-soft">None yet.</li> : null}
            </ul>
            <Link href="/app/invoices/new" className="mt-3 inline-block text-sm text-pine">
              New invoice
            </Link>
          </section>
          <section className="rounded-3xl border border-line bg-card p-4">
            <h2 className="font-medium">Schedule a follow-up</h2>
            <p className="mt-1 text-xs text-ink-soft">It stays here until you press Send.</p>
            <form action={scheduleLeadFollowUp} className="mt-3 space-y-2">
              <input type="hidden" name="contact_id" value={contact.id} />
              <input type="date" name="scheduled_for" required className={fieldClass} />
              <Button>Schedule</Button>
            </form>
          </section>
          <section>
            <h2 className="font-serif text-2xl">Timeline</h2>
            <ul className="mt-3 space-y-3">
              {(activity ?? []).map((item) => (
                <li key={item.id} className="border-l-2 border-copper pl-3 text-sm">
                  <p>{item.summary}</p>
                  <p className="text-xs text-ink-soft">{formatDate(item.created_at.slice(0, 10))}</p>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
