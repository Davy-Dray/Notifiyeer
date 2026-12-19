import { Menu } from "lucide-react";
import { useLocation } from "react-router-dom";
import { cn } from "../../lib/cn";
import { BrandMark } from "./BrandMark";
import { getVisibleNavItems } from "./navigation";
import { ThemeToggle } from "./ThemeToggle";

export interface TopBarProps {
  onOpenMobileMenu: () => void;
}

export function TopBar({ onOpenMobileMenu }: TopBarProps) {
  const { pathname } = useLocation();
  const currentNav = getVisibleNavItems().find((item) =>
    item.to === "/" ? pathname === "/" : pathname.startsWith(item.to),
  );

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-surface/95 px-4 backdrop-blur-xs lg:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className={cn(
            "inline-flex h-11 w-11 items-center justify-center rounded-md text-ink-muted transition-colors cursor-pointer lg:hidden",
            "hover:bg-surface-subtle hover:text-ink",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          )}
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="lg:hidden">
          <BrandMark />
        </div>

        <div className="hidden lg:flex lg:items-center lg:gap-2 min-w-0">
          <span className="text-sm font-semibold text-ink truncate">
            {currentNav?.label ?? "Notifyeer"}
          </span>
          {currentNav?.description && (
            <>
              <span className="text-border-strong" aria-hidden="true">
                /
              </span>
              <span className="text-xs text-ink-muted truncate">{currentNav.description}</span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <ThemeToggle />
      </div>
    </header>
  );
}
