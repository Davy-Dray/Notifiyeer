import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppProviders, AppRoutes } from "./App";
import { ErrorBoundary } from "./components/layout/ErrorBoundary";
import { Button } from "./components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./components/ui/Dialog";
import { ToastProvider, useToast } from "./components/ui/Toast";
import { DEFAULT_PREVIEW_AUTH_STATE } from "./context/AuthShellContext";

function mockHealthFetch(status: number, body: unknown) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.startsWith("/api/v1/users")) {
      return new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.startsWith("/api/v1/deliveries")) {
      return new Response(JSON.stringify({ data: [], nextCursor: null }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  });
}

function ControlledCrash({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error("Simulated render crash");
  }
  return <p>Recovered cleanly</p>;
}

function ToastHarness() {
  const { toast } = useToast();
  return (
    <div>
      <button type="button" onClick={() => toast({ variant: "info", title: "Queued item" })}>
        Trigger Info
      </button>
      <button type="button" onClick={() => toast({ variant: "error", title: "Delivery error" })}>
        Trigger Error
      </button>
    </div>
  );
}

describe("Notifyeer web shell", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
  });

  it("renders navigation landmarks, skip link, and parses 200 /health stack readiness", async () => {
    mockHealthFetch(200, {
      service: "notifyeer-api",
      status: "ok",
      timestamp: "2026-12-19T12:00:00.000Z",
      dependencies: { postgres: "ok", rabbitmq: "ok" },
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppProviders authState={DEFAULT_PREVIEW_AUTH_STATE} healthPollIntervalMs={0}>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    const skipLink = screen.getByRole("link", { name: "Skip to main content" });
    expect(skipLink).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getByRole("banner")).toBeInTheDocument();
    const mainNav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(mainNav).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("API healthy")).toBeInTheDocument();
    });
    expect(screen.getByText("Operational")).toBeInTheDocument();
    expect(screen.getAllByText("Connected")).toHaveLength(2);

    await user.click(within(mainNav).getByRole("link", { name: /Topics/i }));
    expect(screen.getByRole("heading", { level: 1, name: "Topics" })).toBeInTheDocument();

    await user.click(within(mainNav).getByRole("link", { name: /Delivery Logs/i }));
    expect(screen.getByRole("heading", { level: 1, name: "Delivery Logs" })).toBeInTheDocument();

    await user.click(within(mainNav).getByRole("link", { name: /Preferences/i }));
    expect(screen.getByRole("heading", { level: 1, name: "Preferences" })).toBeInTheDocument();

    await user.click(within(mainNav).getByRole("link", { name: /Users/i }));
    expect(screen.getByRole("heading", { level: 1, name: "Users" })).toBeInTheDocument();
  });

  it("parses degraded JSON payload even on HTTP 503 from /health", async () => {
    mockHealthFetch(503, {
      service: "notifyeer-api",
      status: "degraded",
      timestamp: "2026-12-19T12:00:00.000Z",
      dependencies: { postgres: "ok", rabbitmq: "error" },
    });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppProviders authState={DEFAULT_PREVIEW_AUTH_STATE} healthPollIntervalMs={0}>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("API degraded")).toBeInTheDocument();
    });
    expect(screen.getByText("Degraded")).toBeInTheDocument();
    expect(screen.getByText("Error")).toBeInTheDocument();
  });

  it("shows unreachable state without crashing when /health fails", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Network down"));

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppProviders authState={DEFAULT_PREVIEW_AUTH_STATE} healthPollIntervalMs={0}>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("API unreachable")).toBeInTheDocument();
    });
    expect(screen.getByText("Unable to reach Notifyeer API")).toBeInTheDocument();
  });

  it("renders centered AuthLayout on /login and 404 on unknown routes", () => {
    mockHealthFetch(200, {
      service: "notifyeer-api",
      status: "ok",
      timestamp: "2026-12-19T12:00:00.000Z",
      dependencies: { postgres: "ok", rabbitmq: "ok" },
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <AppProviders healthPollIntervalMs={0}>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Sign in to Notifyeer" }),
    ).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={["/does-not-exist"]}>
        <AppProviders authState={DEFAULT_PREVIEW_AUTH_STATE} healthPollIntervalMs={0}>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    expect(screen.getByText("404 — Page not found")).toBeInTheDocument();
  });

  it("catches render errors in ErrorBoundary and recovers on Try again", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const user = userEvent.setup();

    let shouldThrow = true;

    const { rerender } = render(
      <ErrorBoundary
        onReset={() => {
          shouldThrow = false;
        }}
      >
        <ControlledCrash shouldThrow={shouldThrow} />
      </ErrorBoundary>,
    );

    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByText("Simulated render crash")).toBeInTheDocument();

    shouldThrow = false;
    rerender(
      <ErrorBoundary>
        <ControlledCrash shouldThrow={false} />
      </ErrorBoundary>,
    );
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByText("Recovered cleanly")).toBeInTheDocument();

    consoleErrorSpy.mockRestore();
  });

  it("opens Radix Dialog and closes it with Escape key", async () => {
    const user = userEvent.setup();

    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Launch modal</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm action</DialogTitle>
            <DialogDescription>Press Escape to dismiss.</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>,
    );

    await user.click(screen.getByRole("button", { name: "Launch modal" }));
    expect(screen.getByRole("dialog", { name: "Confirm action" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("announces polite status toasts and assertive error alerts", async () => {
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Trigger Info" }));
    expect(screen.getByRole("status")).toHaveTextContent("Queued item");

    await user.click(screen.getByRole("button", { name: "Trigger Error" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Delivery error");
  });

  it("switches themes through the TopBar ThemeToggle menu and persists choice (covers: AC-2)", async () => {
    mockHealthFetch(200, {
      service: "notifyeer-api",
      status: "ok",
      timestamp: "2026-12-19T12:00:00.000Z",
      dependencies: { postgres: "ok", rabbitmq: "ok" },
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppProviders authState={DEFAULT_PREVIEW_AUTH_STATE} healthPollIntervalMs={0}>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: /Theme:/i }));
    await user.click(screen.getByRole("menuitemradio", { name: "Dark" }));

    expect(window.localStorage.getItem("notifyeer-theme")).toBe("dark");
    expect(document.documentElement).toHaveClass("dark");
  });

  it("opens the mobile navigation drawer and closes it after navigating (covers: AC-3, AC-6)", async () => {
    mockHealthFetch(200, {
      service: "notifyeer-api",
      status: "ok",
      timestamp: "2026-12-19T12:00:00.000Z",
      dependencies: { postgres: "ok", rabbitmq: "ok" },
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppProviders authState={DEFAULT_PREVIEW_AUTH_STATE} healthPollIntervalMs={0}>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const drawer = screen.getByRole("dialog", { name: "Notifyeer" });
    expect(drawer).toBeInTheDocument();

    await user.click(within(drawer).getByRole("link", { name: /Topics/i }));
    expect(screen.getByRole("heading", { level: 1, name: "Topics" })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Notifyeer" })).not.toBeInTheDocument();
    });
  });

  it("renders Admin RoleBadge on both /users sidebar link and /users page header (covers: AC-3)", async () => {
    mockHealthFetch(200, {
      service: "notifyeer-api",
      status: "ok",
      timestamp: "2026-12-19T12:00:00.000Z",
      dependencies: { postgres: "ok", rabbitmq: "ok" },
    });

    render(
      <MemoryRouter initialEntries={["/users"]}>
        <AppProviders authState={DEFAULT_PREVIEW_AUTH_STATE} healthPollIntervalMs={0}>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    const mainNav = screen.getByRole("navigation", { name: "Main navigation" });
    const usersLink = within(mainNav).getByRole("link", { name: /Users/i });
    expect(within(usersLink).getByText("Admin")).toBeInTheDocument();

    const mainRegion = screen.getByRole("main");
    expect(
      within(mainRegion).getByRole("heading", { level: 1, name: "Users" }),
    ).toBeInTheDocument();
    expect(within(mainRegion).getAllByText("Admin").length).toBeGreaterThanOrEqual(1);
  });

  it("renders the dev /design component gallery route (covers: AC-3, AC-4)", () => {
    mockHealthFetch(200, {
      service: "notifyeer-api",
      status: "ok",
      timestamp: "2026-12-19T12:00:00.000Z",
      dependencies: { postgres: "ok", rabbitmq: "ok" },
    });

    render(
      <MemoryRouter initialEntries={["/design"]}>
        <AppProviders healthPollIntervalMs={0}>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Design System Gallery" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Exhaustive Domain Badges")).toBeInTheDocument();
  });

  it("never nests interactive buttons inside links across any route (covers: AC-6)", () => {
    mockHealthFetch(200, {
      service: "notifyeer-api",
      status: "ok",
      timestamp: "2026-12-19T12:00:00.000Z",
      dependencies: { postgres: "ok", rabbitmq: "ok" },
    });

    for (const route of ["/login", "/topics", "/logs", "/preferences", "/users", "/missing"]) {
      const { container, unmount } = render(
        <MemoryRouter initialEntries={[route]}>
          <AppProviders
            authState={route === "/login" ? undefined : DEFAULT_PREVIEW_AUTH_STATE}
            healthPollIntervalMs={0}
          >
            <AppRoutes />
          </AppProviders>
        </MemoryRouter>,
      );

      expect(container.querySelector("a button")).toBeNull();
      expect(container.querySelector("button a")).toBeNull();
      unmount();
    }
  });
});
