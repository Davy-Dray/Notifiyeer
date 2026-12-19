import * as RadixSwitch from "@radix-ui/react-switch";
import { useId } from "react";
import { cn } from "../../lib/cn";

export interface SwitchProps {
  label: string;
  description?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export function Switch({
  label,
  description,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled = false,
  id,
  className,
}: SwitchProps) {
  const generatedId = useId();
  const switchId = id ?? generatedId;
  const descId = description ? `${switchId}-desc` : undefined;

  return (
    <div className={cn("flex items-start justify-between gap-4", className)}>
      <div className="flex flex-col gap-0.5">
        <label
          htmlFor={switchId}
          className={cn(
            "text-sm font-medium text-ink",
            disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
          )}
        >
          {label}
        </label>
        {description && (
          <p id={descId} className="text-xs text-ink-muted">
            {description}
          </p>
        )}
      </div>
      <RadixSwitch.Root
        id={switchId}
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-describedby={descId}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-border-strong bg-surface-subtle transition-colors",
          "data-[state=checked]:border-accent data-[state=checked]:bg-accent",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          "disabled:cursor-not-allowed disabled:opacity-50",
        )}
      >
        <RadixSwitch.Thumb
          className={cn(
            "pointer-events-none block h-4 w-4 translate-x-0.5 rounded-full bg-canvas shadow-sm transition-transform",
            "data-[state=checked]:translate-x-5.5 data-[state=checked]:bg-accent-foreground",
          )}
        />
      </RadixSwitch.Root>
    </div>
  );
}
