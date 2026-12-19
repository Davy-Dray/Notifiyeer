import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sidebar } from "../components/layout/Sidebar";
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

describe("AuthShellContext (AC-5)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exposes clearly labeled dev preview admin state by default with no secret fields (covers: AC-5)", () => {
    render(
      <AuthShellProvider>
        <AuthReadout />
      </AuthShellProvider>,
    );

    expect(screen.getByTestId("auth-name")).toHaveTextContent("Local Admin (Preview)");
    expect(screen.getByTestId("auth-role")).toHaveTextContent("admin");
    expect(screen.getByTestId("auth-preview")).toHaveTextContent("true");
    expect(screen.getByTestId("auth-authenticated")).toHaveTextContent("true");
    expect("passwordHash" in (DEFAULT_PREVIEW_AUTH_STATE.user ?? {})).toBe(false);
  });

  it("renders signed-out state safely in Sidebar when unauthenticated override is provided (covers: AC-5)", () => {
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
      </MemoryRouter>,
    );

    expect(screen.getByText("Signed out")).toBeInTheDocument();
    expect(screen.queryByText("Preview mode")).not.toBeInTheDocument();
    expect(screen.queryByText("Authenticated")).not.toBeInTheDocument();
  });
});
