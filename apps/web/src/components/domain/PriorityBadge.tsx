import type { NotificationPriority } from "@notifyeer/shared";
import { ArrowDown, ArrowUp, type LucideIcon, Minus, Zap } from "lucide-react";
import { Badge, type BadgeTone } from "../ui/Badge";

interface PriorityConfig {
  label: string;
  tone: BadgeTone;
  icon: LucideIcon;
}

export const PRIORITY_CONFIG: Record<NotificationPriority, PriorityConfig> = {
  low: { label: "Low", tone: "slate", icon: ArrowDown },
  normal: { label: "Normal", tone: "zinc", icon: Minus },
  high: { label: "High", tone: "amber", icon: ArrowUp },
  urgent: { label: "Urgent", tone: "red", icon: Zap },
};

export interface PriorityBadgeProps {
  priority: NotificationPriority;
  className?: string;
}

export function PriorityBadge({ priority, className }: PriorityBadgeProps) {
  const config = PRIORITY_CONFIG[priority];
  const Icon = config.icon;

  return (
    <Badge tone={config.tone} className={className}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
    </Badge>
  );
}
