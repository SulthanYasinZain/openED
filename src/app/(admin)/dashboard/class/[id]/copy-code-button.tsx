"use client";

import { Copy01Icon, Tick01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import { toast } from "sonner";

export default function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("Class code copied");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Unable to copy class code");
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy class code ${code}`}
      className="border-border bg-muted/40 hover:bg-muted focus-visible:ring-ring inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-xs font-medium text-foreground transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
    >
      <span>{code}</span>
      <HugeiconsIcon
        icon={copied ? Tick01Icon : Copy01Icon}
        size={12}
        strokeWidth={2}
        className={copied ? "text-emerald-600" : "text-muted-foreground"}
        aria-hidden="true"
      />
    </button>
  );
}
