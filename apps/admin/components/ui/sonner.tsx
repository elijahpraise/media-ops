"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheck, CircleX, Info, TriangleAlert, LoaderCircle } from "lucide-react"
import { cn } from "cn"

/** Design: "Toast" (success | error | info). The icon sits in a 32px tinted square. */
function ToastIcon({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <span className={cn("flex size-8 items-center justify-center rounded-control [&>svg]:size-[18px]", tone)}>
      {children}
    </span>
  )
}

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      gap={8}
      closeButton
      icons={{
        success: <ToastIcon tone="bg-success-soft text-success-text"><CircleCheck /></ToastIcon>,
        info: <ToastIcon tone="bg-primary-soft text-primary-soft-foreground"><Info /></ToastIcon>,
        warning: <ToastIcon tone="bg-warning-soft text-warning-text"><TriangleAlert /></ToastIcon>,
        error: <ToastIcon tone="bg-destructive-soft text-destructive-text"><CircleX /></ToastIcon>,
        loading: <ToastIcon tone="bg-muted text-muted-foreground"><LoaderCircle className="animate-spin" /></ToastIcon>,
      }}
      style={
        {
          "--normal-bg": "var(--background)",
          "--normal-text": "var(--foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius-card)",
          "--width": "380px",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast items-start! gap-3! p-3! pr-10! shadow-popover!",
          icon: "m-0! size-8! shrink-0",
          content: "gap-0.5! pt-0.5",
          title: "text-base! font-semibold! text-foreground!",
          description: "text-sm! leading-4! text-muted-foreground!",
          closeButton: "top-3! right-3! left-auto! size-4! transform-none! rounded-sm! border-0! bg-transparent! text-muted-foreground! hover:text-foreground! [&>svg]:size-4!",
        },
      }}
      {...props}
    />
  )
}

export { Toaster, ToastIcon }
