import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export type DrawerSide = "left" | "right";

export interface DrawerProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: DrawerSide;
  title: string;
  description?: string;
  trigger?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Drawer({
  open,
  onOpenChange,
  side = "right",
  title,
  description,
  trigger,
  children,
  className,
}: DrawerProps) {
  const sideClasses =
    side === "left"
      ? "left-0 border-r animate-slide-in-left"
      : "right-0 border-l animate-slide-in-right";

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <RadixDialog.Trigger asChild>{trigger}</RadixDialog.Trigger>}
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-50 bg-backdrop animate-fade-in" />
        <RadixDialog.Content
          className={cn(
            "fixed inset-y-0 z-50 flex w-full max-w-xs flex-col border-border bg-surface text-ink shadow-lg",
            sideClasses,
            className,
          )}
        >
          <div className="flex items-start justify-between gap-2 border-b border-border px-4 py-3.5">
            <div className="min-w-0">
              <RadixDialog.Title className="text-sm font-semibold text-ink">
                {title}
              </RadixDialog.Title>
              {description && (
                <RadixDialog.Description className="mt-0.5 text-xs text-ink-muted">
                  {description}
                </RadixDialog.Description>
              )}
            </div>
            <RadixDialog.Close
              aria-label="Close panel"
              className={cn(
                "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-ink-muted",
                "hover:bg-surface-subtle hover:text-ink transition-colors cursor-pointer",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              )}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </RadixDialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto p-4">{children}</div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
