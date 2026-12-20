import type { DeliveryStatus } from "@notifyeer/shared";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  type LucideIcon,
  Moon,
  XOctagon,
} from "lucide-react";
import { cn } from "../../lib/cn";
import { Badge, type BadgeTone } from "../ui/Badge";

interface DeliveryStatusConfig {
  label: string;
  tone: BadgeTone;
  icon: LucideIcon;
  spin?: boolean;
}

export const DELIVERY_STATUS_CONFIG: Record<DeliveryStatus, DeliveryStatusConfig> = {
  queued: { label: "Queued", tone: "slate", icon: Clock },
  held: { label: "Held", tone: "amber", icon: Moon },
  processing: { label: "Processing", tone: "blue", icon: Loader2, spin: true },
  sent: { label: "Sent", tone: "emerald", icon: CheckCircle2 },
  failed: { label: "Failed", tone: "orange", icon: AlertTriangle },
  dead_letter: { label: "Dead Letter", tone: "red", icon: XOctagon },
};

export interface DeliveryStatusBadgeProps {
  status: DeliveryStatus;
  className?: string;
}

export function DeliveryStatusBadge({ status, className }: DeliveryStatusBadgeProps) {
  const config = DELIVERY_STATUS_CONFIG[status];
  const Icon = config.icon;

  return (
    <Badge tone={config.tone} className={className}>
      <Icon className={cn("h-3 w-3 shrink-0", config.spin && "animate-spin")} aria-hidden="true" />
      <span>{config.label}</span>
    </Badge>
  );
}
