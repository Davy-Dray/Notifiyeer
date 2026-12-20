import { cn } from "../../lib/cn";

export interface BrandMarkProps {
  compact?: boolean;
  className?: string;
}

export function BrandMark({ compact = false, className }: BrandMarkProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="28" height="28" rx="7" className="fill-accent" />
        <path
          d="M14 6.5C11.1 6.5 9 8.7 9 11.6V15.2L7.6 17.3C7.3 17.7 7.6 18.3 8.1 18.3H19.9C20.4 18.3 20.7 17.7 20.4 17.3L19 15.2V11.6C19 8.7 16.9 6.5 14 6.5Z"
          className="stroke-accent-foreground"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12.2 20.3C12.6 21 13.25 21.5 14 21.5C14.75 21.5 15.4 21 15.8 20.3"
          className="stroke-accent-foreground"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <circle cx="20" cy="8" r="2.25" className="fill-accent-foreground" />
      </svg>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-sm font-semibold tracking-tight text-ink">Notifyeer</span>
          <span className="mt-0.5 text-[0.6875rem] font-medium text-ink-muted">Console</span>
        </span>
      )}
    </span>
  );
}
