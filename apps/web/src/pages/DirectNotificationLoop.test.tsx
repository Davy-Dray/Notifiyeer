import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppProviders, AppRoutes } from "../App";
import { TOKEN_STORAGE_KEY } from "../lib/api-client";

const ADMIN_USER = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "admin@notifyeer.local",
  displayName: "Admin User",
  role: "admin" as const,
  createdAt: "2026-12-19T12:00:00.000Z",
  updatedAt: "2026-12-19T12:00:00.000Z",
};

const ALICE_USER = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "alice@notifyeer.local",
  displayName: "Alice Member",
  role: "member" as const,
  createdAt: "2026-12-19T12:00:00.000Z",
  updatedAt: "2026-12-19T12:00:00.000Z",
};

const SAMPLE_DELIVERY = {
  id: "33333333-3333-4333-8333-333333333333",
  notificationId: "44444444-4444-4444-8444-444444444444",
  userId: ALICE_USER.id,
  channel: "email" as const,
  recipientAddress: ALICE_USER.email,
  priority: "high" as const,
  status: "sent" as const,
  attemptCount: 1,
  maxAttempts: 3,
  processingStartedAt: "2026-12-19T12:00:00.000Z",
  heldUntil: null,
  nextRetryAt: null,
  sentAt: "2026-12-19T12:00:01.000Z",
  deadLetteredAt: null,
  lastError: null,
  createdAt: "2026-12-19T12:00:00.000Z",
  updatedAt: "2026-12-19T12:00:01.000Z",
};

describe("Direct notification loop web flows (AC-7)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("redirects unauthenticated visitors from / to /login and supports signing in", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/auth/login") {
        return new Response(JSON.stringify({ token: "jwt-123", user: ADMIN_USER }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.startsWith("/api/v1/users")) {
        return new Response(JSON.stringify({ data: [ADMIN_USER, ALICE_USER] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.startsWith("/api/v1/deliveries")) {
        return new Response(JSON.stringify({ data: [SAMPLE_DELIVERY], nextCursor: null }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({
          service: "api",
          status: "ok",
          timestamp: "2026-12-19T12:00:00.000Z",
          dependencies: { postgres: "ok", rabbitmq: "ok" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppProviders healthPollIntervalMs={0}>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Sign in to Notifyeer" }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Email address/i), "admin@notifyeer.local");
    await user.type(screen.getByLabelText(/Password/i), "Password123!");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: "Overview" })).toBeInTheDocument();
    });
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBe("jwt-123");
    expect(screen.getByText("Send Direct Notification")).toBeInTheDocument();
  });

  it("hides admin send controls and redirects members away from /users", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith("/api/v1/deliveries")) {
        return new Response(JSON.stringify({ data: [], nextCursor: null }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({
          service: "api",
          status: "ok",
          timestamp: "2026-12-19T12:00:00.000Z",
          dependencies: { postgres: "ok", rabbitmq: "ok" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    render(
      <MemoryRouter initialEntries={["/users"]}>
        <AppProviders
          authState={{
            user: ALICE_USER,
            role: "member",
            isAuthenticated: true,
            isLoading: false,
            isPreviewMode: false,
          }}
          healthPollIntervalMs={0}
        >
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: "Overview" })).toBeInTheDocument();
    });
    expect(screen.queryByText("Send Direct Notification")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Users/i })).not.toBeInTheDocument();
  });

  it("opens the delivery detail drawer on /logs showing notification body and attempts", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === `/api/v1/deliveries/${SAMPLE_DELIVERY.id}`) {
        return new Response(
          JSON.stringify({
            ...SAMPLE_DELIVERY,
            notification: {
              id: SAMPLE_DELIVERY.notificationId,
              title: "Deploy complete",
              body: "Release v1.0.0 is live.",
              priority: "high",
              metadata: null,
              createdByUserId: ADMIN_USER.id,
              createdAt: "2026-12-19T12:00:00.000Z",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url === `/api/v1/deliveries/${SAMPLE_DELIVERY.id}/attempts`) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "55555555-5555-4555-8555-555555555555",
                deliveryId: SAMPLE_DELIVERY.id,
                attemptNumber: 1,
                channel: "email",
                status: "succeeded",
                errorMessage: null,
                providerResponse: { simulated: true, adapter: "simulated-email" },
                durationMs: 14,
                attemptedAt: "2026-12-19T12:00:01.000Z",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.startsWith("/api/v1/deliveries")) {
        return new Response(JSON.stringify({ data: [SAMPLE_DELIVERY], nextCursor: null }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({
          service: "api",
          status: "ok",
          timestamp: "2026-12-19T12:00:00.000Z",
          dependencies: { postgres: "ok", rabbitmq: "ok" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/logs"]}>
        <AppProviders
          authState={{
            user: ADMIN_USER,
            role: "admin",
            isAuthenticated: true,
            isLoading: false,
            isPreviewMode: false,
          }}
          healthPollIntervalMs={0}
        >
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    const inspectBtn = await screen.findByRole("button", {
      name: `Inspect delivery ${SAMPLE_DELIVERY.id}`,
    });
    await user.click(inspectBtn);

    await waitFor(() => {
      expect(screen.getByText("Deploy complete")).toBeInTheDocument();
    });
    expect(screen.getByText("Release v1.0.0 is live.")).toBeInTheDocument();
    expect(screen.getByText("Attempt #1")).toBeInTheDocument();
    expect(screen.getByText("14ms")).toBeInTheDocument();
  });

  it("supports switching to the Register tab on /login and signing up a new member", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/auth/register") {
        return new Response(JSON.stringify({ token: "reg-jwt-456", user: ALICE_USER }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.startsWith("/api/v1/deliveries")) {
        return new Response(JSON.stringify({ data: [], nextCursor: null }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({
          service: "api",
          status: "ok",
          timestamp: "2026-12-19T12:00:00.000Z",
          dependencies: { postgres: "ok", rabbitmq: "ok" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <AppProviders healthPollIntervalMs={0}>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("tab", { name: "Register" }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Create your Notifyeer account" }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Display name/i), "Alice Member");
    await user.type(screen.getByLabelText(/Email address/i), "alice@notifyeer.local");
    await user.type(screen.getByLabelText(/Password/i), "Password123!");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: "Overview" })).toBeInTheDocument();
    });
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBe("reg-jwt-456");
  });

  it("paginates /logs with Load more when nextCursor is present (covers: AC-6, AC-7)", async () => {
    const SECOND_DELIVERY = {
      ...SAMPLE_DELIVERY,
      id: "66666666-6666-4666-8666-666666666666",
      recipientAddress: "bob@notifyeer.local",
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("cursor=page-2-cursor")) {
        return new Response(JSON.stringify({ data: [SECOND_DELIVERY], nextCursor: null }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.startsWith("/api/v1/deliveries")) {
        return new Response(
          JSON.stringify({ data: [SAMPLE_DELIVERY], nextCursor: "page-2-cursor" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          service: "api",
          status: "ok",
          timestamp: "2026-12-19T12:00:00.000Z",
          dependencies: { postgres: "ok", rabbitmq: "ok" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/logs"]}>
        <AppProviders
          authState={{
            user: ADMIN_USER,
            role: "admin",
            isAuthenticated: true,
            isLoading: false,
            isPreviewMode: false,
          }}
          healthPollIntervalMs={0}
        >
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    const loadMoreBtn = await screen.findByRole("button", { name: "Load more" });
    await user.click(loadMoreBtn);

    expect(await screen.findByText("bob@notifyeer.local")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });
});
