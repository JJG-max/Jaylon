import { Logo } from "@/components/logo";

export const metadata = { title: "Set up DueNorth" };

export default function SetupPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <Logo />
      <h1 className="mt-8 font-serif text-4xl">Connect Supabase to open the app</h1>
      <p className="mt-4 text-ink-soft">
        The marketing site works without keys. Invoices, clients, and login need a Supabase project. Copy <code>.env.example</code> to <code>.env.local</code>, fill in the URL and publishable key, then restart <code>npm run dev</code>.
      </p>
      <p className="mt-4 text-sm text-ink-soft">The README walks through every key, including Stripe, email, and the optional AI provider.</p>
    </main>
  );
}
