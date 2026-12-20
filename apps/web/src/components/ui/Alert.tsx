import { AlertTriangle, CheckCircle2, Info, XOctagon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export type AlertVariant = "info" | "success" | "warning" | "error";

export interface AlertProps {
  variant?: AlertVariant;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

const variantConfig: Record<
  AlertVariant,
  { container: string; icon: typeof Info; role: "status" | "alert" }
> = {
  info: {
    container: "bg-info-surface border-info-border text-info-ink",
    icon: Info,
    role: "status",
  },
  success: {
    container: "bg-success-surface border-success-border text-success-ink",
    icon: CheckCircle2,
    role: "status",
  },
  warning: {
    container: "bg-warning-surface border-warning-border text-warning-ink",
    icon: AlertTriangle,
    role: "status",
  },
  error: {
    container: "bg-danger-surface border-danger-border text-danger-ink",
    icon: XOctagon,
    role: "alert",
  },
};

export function Alert({ variant = "info", title, description, action, className }: AlertProps) {
  const config = variantConfig[variant];
  const Icon = config.icon;

  return (
    <div
      role={config.role}
      className={cn(
        "flex items-start gap-3 rounded-lg border px-4 py-3 text-sm",
        config.container,
        className,
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-5">{title}</p>
        {description && <div className="mt-1 text-sm leading-5 opacity-95">{description}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
