import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth-forms";
import { Logo } from "@/components/logo";

export const metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12">
      <Logo />
      <h1 className="mt-8 font-serif text-4xl">Welcome back</h1>
      <div className="mt-6">
        <Suspense fallback={<p>Loading…</p>}>
          <LoginForm />
        </Suspense>
      </div>
      <p className="mt-4 text-sm text-ink-soft">
        New here? <Link href="/signup" className="text-pine">Create an account</Link>
      </p>
      <p className="mt-2 text-sm text-ink-soft">
        <Link href="/forgot-password" className="text-pine">Forgot your password?</Link>
      </p>
    </main>
  );
}
