import { formatDate, formatMoney } from "@/lib/format";
import { totalsFromStoredItems } from "@/lib/invoice-math";
import { componentLabel } from "@/lib/tax";
import { StatusPill } from "@/components/ui";

export function InvoiceDocument({
  number,
  status,
  currency,
  issueDate,
  dueDate,
  notes,
  taxComponents,
  items,
  businessName,
  businessLines,
  taxNumber,
  payment,
  clientName,
  clientLines,
}: {
  number: string;
  status: string;
  currency: string;
  issueDate: string;
  dueDate: string;
  notes: string;
  taxComponents: unknown;
  items: { description: string; quantity: string | number; unit_amount_cents: number }[];
  businessName: string;
  businessLines: string[];
  taxNumber: string;
  payment: string;
  clientName: string;
  clientLines: string[];
}) {
  const totals = totalsFromStoredItems(items, taxComponents);
  return (
    <article className="rounded-3xl border border-line bg-card p-6 shadow-sm md:p-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-serif text-3xl text-pine">{businessName || "Invoice"}</p>
          {businessLines.filter(Boolean).map((line) => (
            <p key={line} className="text-sm text-ink-soft">
              {line}
            </p>
          ))}
          {taxNumber ? <p className="mt-2 text-sm text-ink-soft">Tax no. {taxNumber}</p> : null}
        </div>
        <div className="text-right">
          <p className="font-serif text-2xl">{number}</p>
          <StatusPill status={status} />
          <p className="mt-2 text-sm text-ink-soft">Issued {formatDate(issueDate)}</p>
          <p className="text-sm text-ink-soft">Due {formatDate(dueDate)}</p>
        </div>
      </header>
      <section className="mt-8">
        <p className="text-xs uppercase tracking-[0.14em] text-ink-soft">Bill to</p>
        <p className="mt-1 font-medium">{clientName || "—"}</p>
        {clientLines.filter(Boolean).map((line) => (
          <p key={line} className="text-sm text-ink-soft">
            {line}
          </p>
        ))}
      </section>
      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-ink-soft">
              <th className="py-2 font-medium">Description</th>
              <th className="py-2 font-medium">Qty</th>
              <th className="py-2 text-right font-medium">Price</th>
              <th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => {
              const line = totalsFromStoredItems([item], []);
              return (
                <tr key={`${item.description}-${index}`} className="border-b border-line/70">
                  <td className="py-3">{item.description}</td>
                  <td className="py-3">{item.quantity}</td>
                  <td className="py-3 text-right">{formatMoney(item.unit_amount_cents, currency)}</td>
                  <td className="py-3 text-right">{formatMoney(line.subtotalCents, currency)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <dl className="mt-4 ml-auto w-full max-w-xs space-y-1 text-sm">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{formatMoney(totals.subtotalCents, currency)}</dd>
        </div>
        {totals.taxes.map((tax) => (
          <div key={`${tax.label}-${tax.ppm}`} className="flex justify-between text-ink-soft">
            <dt>{componentLabel(tax)}</dt>
            <dd>{formatMoney(tax.cents, currency)}</dd>
          </div>
        ))}
        <div className="flex justify-between border-t border-line pt-2 font-serif text-xl text-ink">
          <dt>Total</dt>
          <dd>{formatMoney(totals.totalCents, currency)}</dd>
        </div>
      </dl>
      {notes ? (
        <section className="mt-8">
          <h2 className="text-xs uppercase tracking-[0.14em] text-ink-soft">Notes</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm">{notes}</p>
        </section>
      ) : null}
      {payment ? (
        <section className="mt-6">
          <h2 className="text-xs uppercase tracking-[0.14em] text-ink-soft">How to pay</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm">{payment}</p>
        </section>
      ) : null}
    </article>
  );
}
