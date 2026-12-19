import type { NotificationChannel } from "@notifyeer/shared";
import { Bell, type LucideIcon, Mail, MessageSquare } from "lucide-react";
import { Badge, type BadgeTone } from "../ui/Badge";

interface ChannelConfig {
  label: string;
  tone: BadgeTone;
  icon: LucideIcon;
}

export const CHANNEL_CONFIG: Record<NotificationChannel, ChannelConfig> = {
  email: { label: "Email", tone: "indigo", icon: Mail },
  sms: { label: "SMS", tone: "teal", icon: MessageSquare },
  push: { label: "Push", tone: "violet", icon: Bell },
};

export interface ChannelBadgeProps {
  channel: NotificationChannel;
  className?: string;
}

export function ChannelBadge({ channel, className }: ChannelBadgeProps) {
  const config = CHANNEL_CONFIG[channel];
  const Icon = config.icon;

  return (
    <Badge tone={config.tone} className={className}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
    </Badge>
  );
}
