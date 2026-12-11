import Link from "next/link";
import { Logo } from "@/components/logo";
import { proPriceLabel } from "@/lib/supabase/env";

export default function HomePage() {
  const price = proPriceLabel();
  return (
    <div>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-4 text-sm">
          <a href="#pricing" className="text-ink-soft">
            Pricing
          </a>
          <Link href="/login" className="text-ink-soft">
            Log in
          </Link>
          <Link href="/signup" className="rounded-full bg-pine px-4 py-2 text-card">
            Start free
          </Link>
        </nav>
      </header>
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-10 md:grid-cols-[1.1fr_0.9fr] md:py-16">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-copper-deep">For freelancers and small studios</p>
            <h1 className="mt-3 font-serif text-5xl leading-[1.05] tracking-tight text-ink md:text-6xl">
              The quiet way to get paid.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-soft">
              DueNorth keeps clients, invoices, and follow-ups in one place. Canadian GST and HST are built in, and new invoices start in Canadian dollars.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/signup" className="rounded-full bg-copper-deep px-5 py-3 text-sm font-medium text-card">
                Create a free account
              </Link>
              <a href="#pricing" className="rounded-full border border-line bg-card px-5 py-3 text-sm">
                See the plans
              </a>
            </div>
          </div>
          <div className="rounded-[28px] bg-pine p-4 text-card shadow-xl">
            <div className="rounded-2xl bg-card p-5 text-ink">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-serif text-2xl text-pine">Northwind Studio</p>
                  <p className="text-sm text-ink-soft">Toronto, ON</p>
                </div>
                <p className="font-serif text-xl">DN-1042</p>
              </div>
              <p className="mt-6 text-sm text-ink-soft">Maple Goods Co.</p>
              <p className="mt-4 text-sm">Brand identity, spring</p>
              <div className="mt-6 flex items-end justify-between border-t border-line pt-4">
                <p className="text-sm text-ink-soft">HST 13%</p>
                <p className="font-serif text-3xl">$2,712.00</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
              {["Lead", "Active", "Overdue"].map((label) => (
                <div key={label} className="rounded-xl bg-white/10 px-2 py-3">
                  {label}
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="mx-auto grid max-w-6xl gap-4 px-5 pb-16 md:grid-cols-3">
          {[
            ["Invoices that look finished", "Line items, provincial tax, a PDF, and a link you can send to a client. Draft, sent, paid, or overdue."],
            ["A follow-up you actually send", "DueNorth drafts the email. Nothing goes out until you press Send, unless you opt an invoice into automatic reminders."],
            ["A pipeline, not a pile of notes", "Lead, active, paid, overdue. Each client keeps a timeline of notes, invoices, and emails."],
          ].map(([title, body]) => (
            <article key={title} className="rounded-3xl border border-line bg-card p-5">
              <h2 className="font-serif text-2xl">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-ink-soft">{body}</p>
            </article>
          ))}
        </section>
        <section id="pricing" className="bg-pine py-16 text-card">
          <div className="mx-auto grid max-w-6xl gap-6 px-5 md:grid-cols-2">
            <article className="rounded-3xl bg-card p-6 text-ink">
              <h2 className="font-serif text-3xl">Free</h2>
              <p className="mt-1 font-serif text-4xl">$0</p>
              <ul className="mt-4 space-y-2 text-sm text-ink-soft">
                <li>5 clients and 5 invoices</li>
                <li>PDF export and a public invoice link</li>
                <li>Editable follow-up templates</li>
              </ul>
              <Link href="/signup" className="mt-6 inline-flex rounded-full border border-line px-4 py-2 text-sm">
                Start free
              </Link>
            </article>
            <article className="rounded-3xl bg-[#143528] p-6">
              <h2 className="font-serif text-3xl">Pro</h2>
              <p className="mt-1 font-serif text-4xl">{price}</p>
              <ul className="mt-4 space-y-2 text-sm text-card/80">
                <li>Unlimited clients and invoices</li>
                <li>AI wording for follow-ups, when you add a key</li>
                <li>Opt-in automatic reminders on unpaid invoices</li>
              </ul>
              <Link href="/signup" className="mt-6 inline-flex rounded-full bg-copper px-4 py-2 text-sm text-card">
                Create an account, then upgrade
              </Link>
            </article>
          </div>
        </section>
        <section className="mx-auto max-w-3xl space-y-6 px-5 py-16">
          <h2 className="font-serif text-3xl">Questions people ask first</h2>
          {[
            ["Do I need an AI account?", "No. With no key, DueNorth writes a plain follow-up you can edit. Add any OpenAI-compatible key later if you want generated wording."],
            ["Will it email my clients by itself?", "Only when you turn on automatic reminders for that invoice, and only on Pro. Every other email waits for you to press Send."],
            ["Can I invoice in US dollars?", "Yes. CAD is the default. You can also choose USD, EUR, or GBP on each invoice."],
          ].map(([question, answer]) => (
            <div key={question}>
              <h3 className="font-medium">{question}</h3>
              <p className="mt-1 text-sm text-ink-soft">{answer}</p>
            </div>
          ))}
        </section>
      </main>
      <footer className="border-t border-line px-5 py-8 text-sm text-ink-soft">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3">
          <p>DueNorth. Confirm tax rates for your province. This is not accounting advice.</p>
          <p>Built to run on your own Supabase project.</p>
        </div>
      </footer>
    </div>
  );
}
