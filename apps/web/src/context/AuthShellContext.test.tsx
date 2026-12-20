import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sidebar } from "../components/layout/Sidebar";
import { ToastProvider } from "../components/ui/Toast";
import { TOKEN_STORAGE_KEY } from "../lib/api-client";
import { ApiHealthProvider } from "./ApiHealthProvider";
import { AuthShellProvider, DEFAULT_PREVIEW_AUTH_STATE, useAuthShell } from "./AuthShellContext";

function AuthReadout() {
  const auth = useAuthShell();
  return (
    <div>
      <span data-testid="auth-name">{auth.user?.displayName ?? "none"}</span>
      <span data-testid="auth-role">{auth.role ?? "none"}</span>
      <span data-testid="auth-preview">{String(auth.isPreviewMode)}</span>
      <span data-testid="auth-authenticated">{String(auth.isAuthenticated)}</span>
    </div>
  );
}

describe("AuthShellContext (AC-7)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("starts unauthenticated when no token is stored and exposes no secret fields", () => {
    render(
      <ToastProvider>
        <AuthShellProvider>
          <AuthReadout />
        </AuthShellProvider>
      </ToastProvider>,
    );

    expect(screen.getByTestId("auth-name")).toHaveTextContent("none");
    expect(screen.getByTestId("auth-role")).toHaveTextContent("none");
    expect(screen.getByTestId("auth-preview")).toHaveTextContent("false");
    expect(screen.getByTestId("auth-authenticated")).toHaveTextContent("false");
    expect("passwordHash" in (DEFAULT_PREVIEW_AUTH_STATE.user ?? {})).toBe(false);
  });

  it("hydrates authenticated user from GET /api/v1/auth/me when a token exists", async () => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, "valid-jwt-token");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          user: {
            id: "11111111-1111-4111-8111-111111111111",
            email: "admin@notifyeer.local",
            displayName: "Admin User",
            role: "admin",
            createdAt: "2026-12-19T12:00:00.000Z",
            updatedAt: "2026-12-19T12:00:00.000Z",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <ToastProvider>
        <AuthShellProvider>
          <AuthReadout />
        </AuthShellProvider>
      </ToastProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("auth-authenticated")).toHaveTextContent("true");
    });
    expect(screen.getByTestId("auth-name")).toHaveTextContent("Admin User");
    expect(screen.getByTestId("auth-role")).toHaveTextContent("admin");
  });

  it("renders signed-out state safely in Sidebar when unauthenticated override is provided", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          service: "notifyeer-api",
          status: "ok",
          timestamp: "2026-12-19T12:00:00.000Z",
          dependencies: { postgres: "ok", rabbitmq: "ok" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthShellProvider
            value={{
              user: null,
              role: null,
              isAuthenticated: false,
              isLoading: false,
              isPreviewMode: false,
            }}
          >
            <ApiHealthProvider pollIntervalMs={0}>
              <Sidebar />
            </ApiHealthProvider>
          </AuthShellProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText("Signed out")).toBeInTheDocument();
    expect(screen.queryByText("Preview mode")).not.toBeInTheDocument();
    expect(screen.queryByText("Authenticated")).not.toBeInTheDocument();
  });
});
