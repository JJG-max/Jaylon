"use client";

import { useState } from "react";

export function CopyLink({ href }: { href: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="rounded-full border border-line bg-card px-4 py-2 text-sm"
      onClick={async () => {
        await navigator.clipboard.writeText(href);
        setCopied(true);
      }}
    >
      {copied ? "Link copied" : "Copy public link"}
    </button>
  );
}
