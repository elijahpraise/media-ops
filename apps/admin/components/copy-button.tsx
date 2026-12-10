"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function CopyButton({ value, label = "Copy", toastTitle }: { value: string; label?: string; toastTitle?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      toast.error("Couldn't access the clipboard");
      return;
    }
    setCopied(true);
    if (toastTitle) toast.success(toastTitle);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Button type="button" variant="ghost" size="icon-xs" onClick={copy} aria-label={label} className="text-subtle-foreground">
      {copied ? <Check className="text-success" /> : <Copy />}
      <span aria-live="polite" className="sr-only">{copied ? "Copied" : ""}</span>
    </Button>
  );
}
