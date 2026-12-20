import { ArrowLeft } from "lucide-react";
import { Link, Outlet } from "react-router-dom";
import { BrandMark } from "./BrandMark";
import { ThemeToggle } from "./ThemeToggle";

export function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-accent-foreground focus:shadow-md"
      >
        Skip to main content
      </a>

      <header className="flex h-14 items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
        <Link
          to="/"
          className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <BrandMark />
        </Link>
        <ThemeToggle />
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex flex-1 flex-col items-center justify-center px-4 py-12 outline-none"
      >
        <Outlet />
      </main>

      <footer className="border-t border-border bg-surface px-4 py-4 text-center text-xs text-ink-muted">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 font-medium text-accent-text hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to companion console</span>
        </Link>
      </footer>
    </div>
  );
}
