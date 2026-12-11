import Link from "next/link";

export const fieldClass =
  "w-full rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-soft/70";

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block space-y-1.5 text-sm">
      <span className="font-medium text-ink">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-ink-soft">{hint}</span> : null}
    </label>
  );
}

export function Button({
  children,
  variant = "primary",
  type = "submit",
  disabled,
}: {
  children: React.ReactNode;
  variant?: "primary" | "quiet" | "danger";
  type?: "submit" | "button";
  disabled?: boolean;
}) {
  const styles = {
    primary: "bg-copper-deep text-card hover:bg-copper",
    quiet: "border border-line bg-card text-ink hover:border-pine",
    danger: "border border-[#e7c4c4] bg-card text-danger hover:bg-[#f6d5d2]",
  }[variant];
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-medium transition disabled:opacity-60 ${styles}`}
    >
      {children}
    </button>
  );
}

export function StatusPill({ status }: { status: string }) {
  const tone: Record<string, string> = {
    lead: "bg-frost text-ink",
    active: "bg-moss text-pine",
    paid: "bg-pine text-card",
    overdue: "bg-[#f6d5d2] text-danger",
    draft: "bg-paper-2 text-ink-soft",
    sent: "bg-[#d7e6f2] text-[#1d4e73]",
    scheduled: "bg-frost text-ink",
    drafted: "bg-moss text-pine",
    skipped: "bg-paper-2 text-ink-soft",
  };
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${tone[status] ?? "bg-paper-2"}`}>
      {status}
    </span>
  );
}

export function Notice({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="status" className="rounded-2xl border border-line bg-card px-4 py-3 text-sm text-ink">
      {message}
    </p>
  );
}

export function Empty({ title, body, href, action }: { title: string; body: string; href?: string; action?: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-line bg-card/70 px-6 py-10 text-center">
      <h2 className="font-serif text-2xl text-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">{body}</p>
      {href && action ? (
        <Link href={href} className="mt-4 inline-flex rounded-full bg-copper-deep px-4 py-2 text-sm font-medium text-card">
          {action}
        </Link>
      ) : null}
    </div>
  );
}

export function PageTitle({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow ? <p className="text-xs font-medium uppercase tracking-[0.16em] text-copper-deep">{eyebrow}</p> : null}
        <h1 className="font-serif text-3xl tracking-tight text-ink md:text-4xl">{title}</h1>
      </div>
      {action}
    </div>
  );
}
