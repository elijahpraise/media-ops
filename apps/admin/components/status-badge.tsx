import { BadgeCheck, CircleDashed, CircleX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { TenantStatus } from "@/lib/tenants";

const STATUS = {
  verified: { label: "Verified", icon: BadgeCheck, variant: "success" },
  unchecked: { label: "Unchecked", icon: CircleDashed, variant: "muted" },
  failing: { label: "Failing", icon: CircleX, variant: "destructive" },
} as const;

/** Design: "Status Badge" (verified | unchecked | failing). */
export function StatusBadge({ status, className }: { status: TenantStatus; className?: string }) {
  const { label, icon: Icon, variant } = STATUS[status];
  return (
    <Badge variant={variant} className={className}>
      <Icon />
      {label}
    </Badge>
  );
}
