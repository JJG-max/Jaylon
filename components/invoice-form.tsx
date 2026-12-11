"use client";

import { useMemo, useState, useTransition } from "react";
import { saveInvoice } from "@/lib/actions/invoices";
import { invoiceTotals, parseMoneyToCents, parseQuantityHundredths } from "@/lib/invoice-math";
import { isProPlan } from "@/lib/plans";
import { CURRENCIES, TAX_PRESETS, resolveTax } from "@/lib/tax";
import { formatMoney } from "@/lib/format";
import { Field, fieldClass } from "@/components/ui";

type Line = { description: string; quantity: string; unitAmount: string };

export type InvoiceFormValues = {
  id?: number;
  contactId: number | null;
  currency: string;
  taxCode: string;
  customPercent: string;
  issueDate: string;
  dueDate: string;
  notes: string;
  autoRemind: boolean;
  followUpDate: string;
  items: Line[];
};

export function InvoiceForm({
  contacts,
  initial,
  plan,
}: {
  contacts: { id: number; name: string }[];
  initial: InvoiceFormValues;
  plan: string;
}) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const pro = isProPlan(plan);

  const preview = useMemo(() => {
    try {
      const tax = resolveTax(values.taxCode, values.customPercent);
      if (!tax.ok) return null;
      const items = values.items.map((item) => ({
        quantityHundredths: parseQuantityHundredths(item.quantity || "0"),
        unitAmountCents: parseMoneyToCents(item.unitAmount || "0"),
      }));
      return { tax, totals: invoiceTotals(items, tax.components) };
    } catch {
      return null;
    }
  }, [values]);

  function updateLine(index: number, patch: Partial<Line>) {
    setValues((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    }));
  }

  function submit(markSent: boolean) {
    setError("");
    start(async () => {
      const result = await saveInvoice({
        ...values,
        markSent,
        scheduleFollowUp: Boolean(values.followUpDate),
      });
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="space-y-5 rounded-3xl border border-line bg-card p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Client">
            <select
              className={fieldClass}
              value={values.contactId ?? ""}
              onChange={(event) =>
                setValues({ ...values, contactId: event.target.value ? Number(event.target.value) : null })
              }
            >
              <option value="">No client yet</option>
              {contacts.map((contact) => (
                <option key={contact.id} value={contact.id}>
                  {contact.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Currency">
            <select
              className={fieldClass}
              value={values.currency}
              onChange={(event) => setValues({ ...values, currency: event.target.value })}
            >
              {CURRENCIES.map((currency) => (
                <option key={currency}>{currency}</option>
              ))}
            </select>
          </Field>
          <Field label="Issue date">
            <input className={fieldClass} type="date" value={values.issueDate} onChange={(event) => setValues({ ...values, issueDate: event.target.value })} />
          </Field>
          <Field label="Due date">
            <input className={fieldClass} type="date" value={values.dueDate} onChange={(event) => setValues({ ...values, dueDate: event.target.value })} />
          </Field>
        </div>
        <Field label="Tax" hint={TAX_PRESETS.find((preset) => preset.code === values.taxCode)?.hint}>
          <select className={fieldClass} value={values.taxCode} onChange={(event) => setValues({ ...values, taxCode: event.target.value })}>
            {TAX_PRESETS.map((preset) => (
              <option key={preset.code} value={preset.code}>
                {preset.label}
              </option>
            ))}
          </select>
        </Field>
        {values.taxCode === "custom" ? (
          <Field label="Custom percent">
            <input className={fieldClass} value={values.customPercent} onChange={(event) => setValues({ ...values, customPercent: event.target.value })} placeholder="13" />
          </Field>
        ) : null}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Line items</h2>
            <button
              type="button"
              className="text-sm text-pine"
              onClick={() => setValues({ ...values, items: [...values.items, { description: "", quantity: "1", unitAmount: "" }] })}
            >
              Add line
            </button>
          </div>
          {values.items.map((item, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-[1fr_90px_120px_auto]">
              <input className={fieldClass} placeholder="Description" value={item.description} onChange={(event) => updateLine(index, { description: event.target.value })} />
              <input className={fieldClass} placeholder="Qty" value={item.quantity} onChange={(event) => updateLine(index, { quantity: event.target.value })} />
              <input className={fieldClass} placeholder="Price" value={item.unitAmount} onChange={(event) => updateLine(index, { unitAmount: event.target.value })} />
              <button
                type="button"
                className="text-sm text-ink-soft"
                onClick={() => setValues({ ...values, items: values.items.filter((_, itemIndex) => itemIndex !== index) })}
                disabled={values.items.length === 1}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <Field label="Notes on the invoice">
          <textarea className={`${fieldClass} min-h-24`} value={values.notes} onChange={(event) => setValues({ ...values, notes: event.target.value })} />
        </Field>
        <Field label="Follow-up date" hint="Creates a reminder you send yourself. Nothing is emailed until you press Send.">
          <input className={fieldClass} type="date" value={values.followUpDate} onChange={(event) => setValues({ ...values, followUpDate: event.target.value })} />
        </Field>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={values.autoRemind}
            disabled={!pro}
            onChange={(event) => setValues({ ...values, autoRemind: event.target.checked })}
          />
          <span>
            Send this reminder automatically on that date.
            {pro ? " You are opting in for this invoice only." : " Included with Pro."}
          </span>
        </label>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={pending} onClick={() => submit(false)} className="rounded-full border border-line bg-card px-4 py-2 text-sm">
            Save draft
          </button>
          <button type="button" disabled={pending} onClick={() => submit(true)} className="rounded-full bg-copper-deep px-4 py-2 text-sm text-card">
            Save and mark sent
          </button>
        </div>
      </div>
      <aside className="h-fit rounded-3xl bg-pine p-5 text-card">
        <p className="text-xs uppercase tracking-[0.16em] text-card/60">Total</p>
        <p className="mt-2 font-serif text-4xl">
          {preview ? formatMoney(preview.totals.totalCents, values.currency) : "—"}
        </p>
        {preview ? (
          <dl className="mt-4 space-y-1 text-sm text-card/80">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{formatMoney(preview.totals.subtotalCents, values.currency)}</dd>
            </div>
            {preview.totals.taxes.map((tax) => (
              <div key={tax.label} className="flex justify-between">
                <dt>{tax.label}</dt>
                <dd>{formatMoney(tax.cents, values.currency)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-3 text-sm text-card/70">Enter quantities and prices to see the total.</p>
        )}
      </aside>
    </div>
  );
}
