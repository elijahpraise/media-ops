import * as React from "react"
import { cn } from "cn"

/** Design: "Key Cap". 22px tall, surface fill, 1px border with a 2px bottom edge, 12px mono muted. */
function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "inline-flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-md border border-b-2 border-border bg-card px-1.5 font-mono text-xs font-medium text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

export { Kbd }
