"use client";

import { useActionState } from "react";
import { saveContact } from "@/lib/actions/clients";
import { Button, Field, fieldClass } from "@/components/ui";

const statuses = ["lead", "active", "paid", "overdue"] as const;

export function ContactForm({
  initial,
}: {
  initial?: {
    id?: number;
    name: string;
    email: string;
    phone: string;
    role: string;
    company: string;
    status: string;
  };
}) {
  const [state, action, pending] = useActionState(saveContact, null);
  const values = initial ?? { name: "", email: "", phone: "", role: "", company: "", status: "lead" };
  return (
    <form action={action} className="max-w-xl space-y-4 rounded-3xl border border-line bg-card p-5">
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <Field label="Name">
        <input className={fieldClass} name="name" defaultValue={values.name} required />
      </Field>
      <Field label="Company">
        <input className={fieldClass} name="company" defaultValue={values.company} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email">
          <input className={fieldClass} name="email" type="email" defaultValue={values.email} />
        </Field>
        <Field label="Phone">
          <input className={fieldClass} name="phone" defaultValue={values.phone} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Role">
          <input className={fieldClass} name="role" defaultValue={values.role} />
        </Field>
        <Field label="Status">
          <select className={fieldClass} name="status" defaultValue={values.status}>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {state?.error ? <p className="text-sm text-danger">{state.error}</p> : null}
      <Button disabled={pending}>{pending ? "Saving…" : "Save client"}</Button>
    </form>
  );
}
