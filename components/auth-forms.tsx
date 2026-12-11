"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { requestPasswordReset, signIn, signUp, updatePassword } from "@/lib/actions/auth";
import { Button, Field, fieldClass } from "@/components/ui";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, null);
  const linkError = useSearchParams().get("error") === "link";
  return (
    <form action={action} className="space-y-4">
      {linkError ? (
        <p role="alert" className="text-sm text-danger">That email link has expired or was already used. Log in, or ask for a new reset link.</p>
      ) : null}
      <Field label="Email">
        <input className={fieldClass} name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password">
        <input className={fieldClass} name="password" type="password" autoComplete="current-password" required />
      </Field>
      {state?.error ? <p className="text-sm text-danger">{state.error}</p> : null}
      <Button disabled={pending}>{pending ? "Signing in…" : "Log in"}</Button>
    </form>
  );
}

export function SignupForm() {
  const [state, action, pending] = useActionState(signUp, null);
  return (
    <form action={action} className="space-y-4">
      <Field label="Your name">
        <input className={fieldClass} name="full_name" required />
      </Field>
      <Field label="Business name" hint="Shown on invoices. You can change it later.">
        <input className={fieldClass} name="business_name" />
      </Field>
      <Field label="Email">
        <input className={fieldClass} name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" hint="At least 8 characters.">
        <input className={fieldClass} name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      {state?.error ? <p className="text-sm text-danger">{state.error}</p> : null}
      <Button disabled={pending}>{pending ? "Creating account…" : "Create account"}</Button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, null);
  return (
    <form action={action} className="space-y-4">
      <Field label="Email">
        <input className={fieldClass} name="email" type="email" autoComplete="email" required />
      </Field>
      {state?.error ? <p className="text-sm text-danger">{state.error}</p> : null}
      {state?.message ? <p role="status" className="text-sm text-ink">{state.message}</p> : null}
      <Button disabled={pending}>{pending ? "Sending…" : "Send reset link"}</Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, null);
  return (
    <form action={action} className="space-y-4">
      <Field label="New password" hint="At least 8 characters.">
        <input className={fieldClass} name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <Field label="Confirm new password">
        <input className={fieldClass} name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      {state?.error ? <p className="text-sm text-danger">{state.error}</p> : null}
      <Button disabled={pending}>{pending ? "Saving…" : "Set new password"}</Button>
    </form>
  );
}
