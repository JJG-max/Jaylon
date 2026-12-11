import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth-forms";
import { Logo } from "@/components/logo";

export const metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12">
      <Logo />
      <h1 className="mt-8 font-serif text-4xl">Reset your password</h1>
      <p className="mt-2 text-sm text-ink-soft">Enter your email and we will send you a link to choose a new one.</p>
      <div className="mt-6">
        <ForgotPasswordForm />
      </div>
      <p className="mt-4 text-sm text-ink-soft">
        <Link href="/login" className="text-pine">Back to log in</Link>
      </p>
    </main>
  );
}
