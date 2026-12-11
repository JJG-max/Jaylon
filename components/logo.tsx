import Link from "next/link";

export function Logo({ light = false, href = "/" }: { light?: boolean; href?: string }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2 font-serif text-xl tracking-tight ${light ? "text-card" : "text-ink"}`}>
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill={light ? "#F3EEE6" : "#1B4332"} />
        <path d="M16 6l3 8h-2.2v12h-1.6V14H13l3-8z" fill={light ? "#1B4332" : "#F3EEE6"} />
        <circle cx="16" cy="16" r="1.7" fill="#C4622D" />
      </svg>
      DueNorth
    </Link>
  );
}
