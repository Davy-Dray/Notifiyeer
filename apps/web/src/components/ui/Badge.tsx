import type { HTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export type BadgeTone =
  "slate" | "zinc" | "amber" | "blue" | "emerald" | "orange" | "red" | "indigo" | "teal" | "violet";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

const toneClasses: Record<BadgeTone, string> = {
  slate: "bg-badge-slate-surface text-badge-slate-ink border-badge-slate-border",
  zinc: "bg-badge-zinc-surface text-badge-zinc-ink border-badge-zinc-border",
  amber: "bg-badge-amber-surface text-badge-amber-ink border-badge-amber-border",
  blue: "bg-badge-blue-surface text-badge-blue-ink border-badge-blue-border",
  emerald: "bg-badge-emerald-surface text-badge-emerald-ink border-badge-emerald-border",
  orange: "bg-badge-orange-surface text-badge-orange-ink border-badge-orange-border",
  red: "bg-badge-red-surface text-badge-red-ink border-badge-red-border",
  indigo: "bg-badge-indigo-surface text-badge-indigo-ink border-badge-indigo-border",
  teal: "bg-badge-teal-surface text-badge-teal-ink border-badge-teal-border",
  violet: "bg-badge-violet-surface text-badge-violet-ink border-badge-violet-border",
};

export function Badge({ tone = "zinc", className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-4 whitespace-nowrap",
        toneClasses[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
