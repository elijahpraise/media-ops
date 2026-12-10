import * as React from "react"
import { cn } from "cn"

const TONES = [
  "bg-pastel-indigo-bg text-pastel-indigo-fg",
  "bg-pastel-green-bg text-pastel-green-fg",
  "bg-pastel-orange-bg text-pastel-orange-fg",
  "bg-pastel-sky-bg text-pastel-sky-fg",
  "bg-pastel-pink-bg text-pastel-pink-fg",
  "bg-pastel-amber-bg text-pastel-amber-fg",
] as const

/** Stable pastel tone for a name, so a tenant keeps its colour across renders and pages. */
function toneFor(seed: string) {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return TONES[h % TONES.length]
}

/** Design: "Avatar". 32px circle, pastel fill, 12px semibold initials. */
function Avatar({
  seed,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & { seed: string }) {
  return (
    <span
      data-slot="avatar"
      aria-hidden
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full font-heading text-xs font-semibold uppercase",
        toneFor(seed),
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}

/** Design: "Cloud Mark". Rounded square with the cloud name's first letter, toned like an avatar. */
function CloudMark({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-bold uppercase",
        toneFor(name),
        className
      )}
    >
      {name.charAt(0)}
    </span>
  )
}

export { Avatar, CloudMark, toneFor }
