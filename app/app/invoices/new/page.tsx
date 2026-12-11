import { InvoiceForm } from "@/components/invoice-form";
import { PageTitle } from "@/components/ui";
import { addDays, businessToday } from "@/lib/format";
import { ppmToPercent } from "@/lib/tax";
import { requireUser } from "@/lib/session";

export const instant = false;
export const metadata = { title: "New invoice" };

export default async function NewInvoicePage() {
  const { supabase, profile } = await requireUser();
  const { data: contacts } = await supabase.from("contacts").select("id, name").order("name");
  const today = businessToday(profile.timezone);
  return (
    <div>
      <PageTitle title="New invoice" />
      <InvoiceForm
        plan={profile.plan}
        contacts={contacts ?? []}
        initial={{
          contactId: contacts?.[0]?.id ?? null,
          currency: profile.default_currency,
          taxCode: profile.default_tax_code,
          customPercent: profile.default_tax_code === "custom" ? ppmToPercent(profile.default_tax_ppm) : "",
          issueDate: today,
          dueDate: addDays(today, 14),
          notes: "",
          autoRemind: false,
          followUpDate: addDays(today, 14),
          items: [{ description: "", quantity: "1", unitAmount: "" }],
        }}
      />
    </div>
  );
}
