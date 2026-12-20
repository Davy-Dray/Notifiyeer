import type { UserRole } from "@notifyeer/shared";
import { type LucideIcon, Shield, User } from "lucide-react";
import { Badge, type BadgeTone } from "../ui/Badge";

interface RoleConfig {
  label: string;
  tone: BadgeTone;
  icon: LucideIcon;
}

export const ROLE_CONFIG: Record<UserRole, RoleConfig> = {
  admin: { label: "Admin", tone: "indigo", icon: Shield },
  member: { label: "Member", tone: "zinc", icon: User },
};

export interface RoleBadgeProps {
  userRole: UserRole;
  className?: string;
}

export function RoleBadge({ userRole, className }: RoleBadgeProps) {
  const config = ROLE_CONFIG[userRole];
  const Icon = config.icon;

  return (
    <Badge tone={config.tone} className={className}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
    </Badge>
  );
}
