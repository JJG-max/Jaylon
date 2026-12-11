import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth-forms";
import { Logo } from "@/components/logo";

export const metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12">
      <Logo />
      <h1 className="mt-8 font-serif text-4xl">Choose a new password</h1>
      <p className="mt-2 text-sm text-ink-soft">You arrive here from the link in the reset email.</p>
      <div className="mt-6">
        <ResetPasswordForm />
      </div>
      <p className="mt-4 text-sm text-ink-soft">
        Link not working? <Link href="/forgot-password" className="text-pine">Ask for a new one</Link>
      </p>
    </main>
  );
}
