"use client";

import { useState } from "react";
import { Check, ClipboardX, Copy } from "lucide-react";
import { ToastIcon } from "@/components/ui/sonner";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Design: "Copy Button" (style label | icon, state default | hover | copied): 28px, bordered,
 * success-soft fill with a success border once copied. "ghost" is the borderless inline form used next to IDs.
 */
export function CopyButton({
  value,
  label = "Copy",
  toastTitle,
  toastShowsValue = false,
  style = "ghost",
  className,
}: {
  value: string;
  label?: string;
  toastTitle?: string;
  /** Show the copied value under the toast title, in mono (design: "Company ID copied" toast). */
  toastShowsValue?: boolean;
  style?: "ghost" | "icon" | "label";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      toast.error("Couldn't access the clipboard", {
        description: "Your browser blocked it. Select the text and press ⌘C instead.",
        icon: <ToastIcon tone="bg-destructive-soft text-destructive-text"><ClipboardX /></ToastIcon>,
      });
      return;
    }
    setCopied(true);
    if (toastTitle) toast.success(toastTitle, toastShowsValue ? { description: value, classNames: { description: "font-mono! text-xs!" } } : undefined);
    setTimeout(() => setCopied(false), 1500);
  }

  const Icon = copied ? Check : Copy;
  const bordered = style !== "ghost";

  return (
    <Button
      type="button"
      variant={bordered ? "outline" : "ghost"}
      size={style === "label" ? "sm" : "icon-xs"}
      onClick={copy}
      aria-label={label}
      className={cn(
        bordered && "h-7 rounded-control",
        style === "icon" && "size-7",
        style === "label" && "px-2 text-foreground",
        !bordered && "text-muted-foreground",
        copied && "border-success-border bg-success-soft text-success-text hover:border-success-border hover:bg-success-soft",
        className,
      )}
    >
      <Icon className={cn("size-3.5", !copied && bordered && "text-muted-foreground")} />
      {style === "label" && (copied ? "Copied" : "Copy")}
      <span aria-live="polite" className="sr-only">{copied ? "Copied" : ""}</span>
    </Button>
  );
}
