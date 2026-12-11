"use client";

import { useActionState } from "react";
import { saveSettings } from "@/lib/actions/settings";
import { CURRENCIES, PROVINCES, TAX_PRESETS, ppmToPercent } from "@/lib/tax";
import type { Profile } from "@/lib/types";
import { Button, Field, fieldClass } from "@/components/ui";

export function SettingsForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState(saveSettings, null);
  return (
    <form action={action} className="space-y-4 rounded-3xl border border-line bg-card p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name">
          <input className={fieldClass} name="full_name" defaultValue={profile.full_name} required />
        </Field>
        <Field label="Business name">
          <input className={fieldClass} name="business_name" defaultValue={profile.business_name} />
        </Field>
        <Field label="Email" hint="This comes from your login and is not edited here.">
          <input className={fieldClass} value={profile.email} readOnly />
        </Field>
        <Field label="Phone">
          <input className={fieldClass} name="phone" defaultValue={profile.phone} />
        </Field>
      </div>
      <Field label="Street address">
        <input className={fieldClass} name="address_line" defaultValue={profile.address_line} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="City">
          <input className={fieldClass} name="city" defaultValue={profile.city} />
        </Field>
        <Field label="Province">
          <select className={fieldClass} name="province" defaultValue={profile.province}>
            {PROVINCES.map((province) => (
              <option key={province.code} value={province.code}>
                {province.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Postal code">
          <input className={fieldClass} name="postal_code" defaultValue={profile.postal_code} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Country">
          <input className={fieldClass} name="country" defaultValue={profile.country} />
        </Field>
        <Field label="Website">
          <input className={fieldClass} name="website" defaultValue={profile.website} />
        </Field>
        <Field label="GST/HST number">
          <input className={fieldClass} name="tax_number" defaultValue={profile.tax_number} />
        </Field>
        <Field label="Default currency">
          <select className={fieldClass} name="default_currency" defaultValue={profile.default_currency}>
            {CURRENCIES.map((currency) => (
              <option key={currency}>{currency}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Default tax">
        <select className={fieldClass} name="default_tax_code" defaultValue={profile.default_tax_code}>
          {TAX_PRESETS.map((preset) => (
            <option key={preset.code} value={preset.code}>
              {preset.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Custom percent" hint="Used only when the default tax is Custom.">
        <input className={fieldClass} name="custom_percent" defaultValue={profile.default_tax_code === "custom" ? ppmToPercent(profile.default_tax_ppm) : ""} />
      </Field>
      <Field label="Timezone">
        <input className={fieldClass} name="timezone" defaultValue={profile.timezone} />
      </Field>
      <Field label="How clients should pay" hint="Shown on the invoice. E-transfer, cheque, or a payment link.">
        <textarea className={`${fieldClass} min-h-24`} name="payment_instructions" defaultValue={profile.payment_instructions} />
      </Field>
      {state?.error ? <p className="text-sm text-danger">{state.error}</p> : null}
      {state?.saved ? <p className="text-sm text-pine">Saved.</p> : null}
      <Button disabled={pending}>{pending ? "Saving…" : "Save business details"}</Button>
    </form>
  );
}
