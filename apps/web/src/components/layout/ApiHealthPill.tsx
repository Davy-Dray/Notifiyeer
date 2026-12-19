import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, WifiOff } from "lucide-react";
import { type ApiHealthStatus, useApiHealth } from "../../context/ApiHealthProvider";
import { cn } from "../../lib/cn";

const statusStyles: Record<
  ApiHealthStatus,
  { label: string; classes: string; icon: typeof CheckCircle2; spin?: boolean }
> = {
  checking: {
    label: "API checking",
    classes: "bg-surface-subtle border-border text-ink-muted",
    icon: Loader2,
    spin: true,
  },
  healthy: {
    label: "API healthy",
    classes: "bg-success-surface border-success-border text-success-ink",
    icon: CheckCircle2,
  },
  degraded: {
    label: "API degraded",
    classes: "bg-warning-surface border-warning-border text-warning-ink",
    icon: AlertTriangle,
  },
  unreachable: {
    label: "API unreachable",
    classes: "bg-danger-surface border-danger-border text-danger-ink",
    icon: WifiOff,
  },
};

export function ApiHealthPill() {
  const { status, isRefreshing, refresh } = useApiHealth();
  const config = statusStyles[status];
  const Icon = config.icon;

  return (
    <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-canvas px-2.5 py-2">
      <span
        role="status"
        aria-live="polite"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
          config.classes,
        )}
      >
        <Icon
          className={cn("h-3 w-3 shrink-0", config.spin && "animate-spin")}
          aria-hidden="true"
        />
        <span>{config.label}</span>
      </span>
      <button
        type="button"
        onClick={() => {
          void refresh();
        }}
        disabled={isRefreshing}
        aria-label="Refresh API health"
        className={cn(
          "inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors cursor-pointer",
          "hover:bg-surface-subtle hover:text-ink disabled:opacity-50",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        )}
      >
        <RefreshCw
          className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
