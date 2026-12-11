import Link from "next/link";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-5 py-16">
      <Logo />
      <h1 className="mt-8 font-serif text-4xl">That page is not here</h1>
      <p className="mt-3 text-ink-soft">The invoice may still be a draft, or the link is old.</p>
      <Link href="/" className="mt-6 inline-flex text-sm text-pine">
        Back home
      </Link>
    </main>
  );
}
