import Link from "next/link";
import { Suspense } from "react";
import { SignupForm } from "@/components/auth-forms";
import { Logo } from "@/components/logo";

export const metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12">
      <Logo />
      <h1 className="mt-8 font-serif text-4xl">Start free</h1>
      <p className="mt-2 text-sm text-ink-soft">Five clients and five invoices. Upgrade when the work picks up.</p>
      <div className="mt-6">
        <Suspense fallback={<p>Loading…</p>}>
          <SignupForm />
        </Suspense>
      </div>
      <p className="mt-4 text-sm text-ink-soft">
        Already have an account? <Link href="/login" className="text-pine">Log in</Link>
      </p>
    </main>
  );
}
