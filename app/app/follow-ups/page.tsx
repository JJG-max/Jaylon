import { Suspense } from "react";
import { sendDueAutoReminders, sendFollowUp, skipFollowUp, writeFollowUpDraft } from "@/lib/actions/follow-ups";
import { formatDate } from "@/lib/format";
import { isProPlan } from "@/lib/plans";
import { requireUser } from "@/lib/session";
import { Button, Empty, Notice, PageTitle, StatusPill, fieldClass } from "@/components/ui";

export const instant = false;
export const metadata = { title: "Follow-ups" };

export default function FollowUpsPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  return (
    <Suspense fallback={<p>Loading follow-ups…</p>}>
      <FollowUps searchParams={searchParams} />
    </Suspense>
  );
}

async function FollowUps({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const { notice } = await searchParams;
  const { supabase, profile } = await requireUser();
  const { data } = await supabase
    .from("follow_ups")
    .select("id, kind, scheduled_for, subject, body, status, contacts(name, email), invoices(number)")
    .order("scheduled_for");
  const rows = data ?? [];
  const open = rows.filter((row) => row.status === "scheduled" || row.status === "drafted");

  return (
    <div className="space-y-6">
      <PageTitle title="Follow-ups" />
      <Notice message={notice} />
      <p className="max-w-2xl text-sm text-ink-soft">
        Drafts stay on this page until you press Send. Automatic reminders only go out for Pro invoices where you opted in.
      </p>
      {isProPlan(profile.plan) ? (
        <form action={sendDueAutoReminders}>
          <Button>Send opted-in reminders that are due</Button>
        </form>
      ) : null}
      {open.length === 0 ? (
        <Empty title="Nothing waiting" body="Schedule a follow-up from a client or while saving an invoice." />
      ) : null}
      <div className="space-y-4">
        {rows.map((row) => {
          const contact = Array.isArray(row.contacts) ? row.contacts[0] : row.contacts;
          const invoice = Array.isArray(row.invoices) ? row.invoices[0] : row.invoices;
          const mailto = contact?.email
            ? `mailto:${contact.email}?subject=${encodeURIComponent(row.subject)}&body=${encodeURIComponent(row.body)}`
            : "";
          return (
            <article key={row.id} className="rounded-3xl border border-line bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{contact?.name ?? "Client"}</p>
                  <p className="text-sm text-ink-soft">
                    {formatDate(row.scheduled_for)} · {invoice?.number ?? row.kind}
                    {contact?.email ? ` · ${contact.email}` : " · no email yet"}
                  </p>
                </div>
                <StatusPill status={row.status} />
              </div>
              {row.status === "sent" || row.status === "skipped" ? (
                <p className="mt-3 whitespace-pre-wrap text-sm text-ink-soft">{row.body}</p>
              ) : (
                <div className="mt-4 space-y-3">
                  <form action={writeFollowUpDraft}>
                    <input type="hidden" name="id" value={row.id} />
                    <button className="text-sm text-pine">Write a draft</button>
                  </form>
                  <form action={sendFollowUp} className="space-y-2">
                    <input type="hidden" name="id" value={row.id} />
                    <input name="subject" defaultValue={row.subject} placeholder="Subject" className={fieldClass} />
                    <textarea name="body" defaultValue={row.body} placeholder="Message" className={`${fieldClass} min-h-32`} />
                    <div className="flex flex-wrap gap-2">
                      <Button>Send</Button>
                      {mailto ? (
                        <a href={mailto} className="rounded-full border border-line px-4 py-2 text-sm">
                          Open in email app
                        </a>
                      ) : null}
                    </div>
                  </form>
                  <form action={skipFollowUp}>
                    <input type="hidden" name="id" value={row.id} />
                    <button className="text-sm text-ink-soft">Skip</button>
                  </form>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
