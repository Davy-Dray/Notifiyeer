import { LogIn, LogOut } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuthShell } from "../../context/AuthShellContext";
import { cn } from "../../lib/cn";
import { RoleBadge } from "../domain/RoleBadge";
import { Badge } from "../ui/Badge";
import { ApiHealthPill } from "./ApiHealthPill";
import { BrandMark } from "./BrandMark";
import { getVisibleNavItems } from "./navigation";

export interface SidebarProps {
  onNavigate?: () => void;
  showBrand?: boolean;
  className?: string;
}

export function Sidebar({ onNavigate, showBrand = true, className }: SidebarProps) {
  const { user, role, isAuthenticated, isPreviewMode, logout } = useAuthShell();
  const navigate = useNavigate();
  const navItems = getVisibleNavItems(role);

  const handleSignOut = () => {
    logout?.();
    onNavigate?.();
    navigate("/login", { replace: true });
  };

  return (
    <div className={cn("flex h-full flex-col bg-surface text-ink", className)}>
      {showBrand && (
        <div className="flex h-14 shrink-0 items-center border-b border-border px-4">
          <Link
            to="/"
            onClick={onNavigate}
            className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <BrandMark />
          </Link>
        </div>
      )}

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === "/"}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      "flex min-h-10 items-center justify-between gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      isActive
                        ? "bg-accent-subtle text-accent-text"
                        : "text-ink-muted hover:bg-surface-subtle hover:text-ink",
                    )
                  }
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.adminOnly && <RoleBadge userRole="admin" />}
                  {item.devOnly && <Badge tone="slate">Dev</Badge>}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex flex-col gap-3 border-t border-border p-3">
        <ApiHealthPill />

        <div className="rounded-md border border-border bg-canvas px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-ink">
              {user ? user.displayName : "Signed out"}
            </span>
            {role && <RoleBadge userRole={role} />}
          </div>
          {user && (
            <p className="mt-0.5 truncate font-mono text-[0.6875rem] text-ink-muted">
              {user.email}
            </p>
          )}
          <div className="mt-2 flex items-center justify-between gap-2">
            {isPreviewMode ? (
              <Badge tone="amber">Preview mode</Badge>
            ) : isAuthenticated ? (
              <span className="text-[0.6875rem] text-ink-muted">Authenticated</span>
            ) : (
              <span className="text-[0.6875rem] text-ink-muted">Not signed in</span>
            )}
            {isAuthenticated && !isPreviewMode ? (
              <button
                type="button"
                onClick={handleSignOut}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1 rounded-sm text-xs font-medium text-accent-text hover:underline",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                )}
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            ) : (
              <Link
                to="/login"
                onClick={onNavigate}
                className={cn(
                  "inline-flex items-center gap-1 rounded-sm text-xs font-medium text-accent-text hover:underline",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                )}
              >
                <LogIn className="h-3 w-3" aria-hidden="true" />
                <span>Sign in</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
