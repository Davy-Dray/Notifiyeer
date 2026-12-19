import { Loader2, Radio, WifiOff } from "lucide-react";
import { cn } from "../../lib/cn";

export type ConnectionState = "live" | "connecting" | "offline";

export interface ConnectionIndicatorProps {
  state: ConnectionState;
  label?: string;
  className?: string;
}

const stateConfig: Record<
  ConnectionState,
  { defaultLabel: string; classes: string; icon: typeof Radio; spin?: boolean }
> = {
  live: {
    defaultLabel: "Live stream",
    classes: "bg-success-surface border-success-border text-success-ink",
    icon: Radio,
  },
  connecting: {
    defaultLabel: "Connecting",
    classes: "bg-warning-surface border-warning-border text-warning-ink",
    icon: Loader2,
    spin: true,
  },
  offline: {
    defaultLabel: "Offline",
    classes: "bg-danger-surface border-danger-border text-danger-ink",
    icon: WifiOff,
  },
};

export function ConnectionIndicator({ state, label, className }: ConnectionIndicatorProps) {
  const config = stateConfig[state];
  const Icon = config.icon;

  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap",
        config.classes,
        className,
      )}
    >
      <Icon
        className={cn("h-3.5 w-3.5 shrink-0", config.spin && "animate-spin")}
        aria-hidden="true"
      />
      <span>{label ?? config.defaultLabel}</span>
    </span>
  );
}
