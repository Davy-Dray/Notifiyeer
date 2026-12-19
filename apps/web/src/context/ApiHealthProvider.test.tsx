import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiHealthProvider, useApiHealth } from "./ApiHealthProvider";

function HealthHarness() {
  const { status, error, health, isRefreshing, refresh } = useApiHealth();
  return (
    <div>
      <span data-testid="health-status">{status}</span>
      <span data-testid="health-error">{error ?? "none"}</span>
      <span data-testid="health-service">{health?.service ?? "none"}</span>
      <span data-testid="health-refreshing">{String(isRefreshing)}</span>
      <button
        type="button"
        onClick={() => {
          void refresh();
        }}
      >
        Refresh now
      </button>
    </div>
  );
}

describe("ApiHealthProvider (AC-3, AC-5)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports unreachable on non-JSON HTTP responses without throwing (covers: AC-3)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("<html>Bad Gateway</html>", { status: 502 }),
    );

    render(
      <ApiHealthProvider pollIntervalMs={0}>
        <HealthHarness />
      </ApiHealthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("health-status")).toHaveTextContent("unreachable");
    });
    expect(screen.getByTestId("health-error")).toHaveTextContent("non-JSON health response");
  });

  it("reports unreachable when JSON payload fails HealthResponseSchema validation (covers: AC-3)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(
      <ApiHealthProvider pollIntervalMs={0}>
        <HealthHarness />
      </ApiHealthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("health-status")).toHaveTextContent("unreachable");
    });
    expect(screen.getByTestId("health-error")).toHaveTextContent("unexpected health payload");
  });

  it("recovers from unreachable to healthy via manual refresh() (covers: AC-3, AC-5)", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValueOnce(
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
      <ApiHealthProvider pollIntervalMs={0}>
        <HealthHarness />
      </ApiHealthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("health-status")).toHaveTextContent("unreachable");
    });

    await user.click(screen.getByRole("button", { name: "Refresh now" }));

    await waitFor(() => {
      expect(screen.getByTestId("health-status")).toHaveTextContent("healthy");
    });
    expect(screen.getByTestId("health-service")).toHaveTextContent("notifyeer-api");
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("ignores stale responses from earlier overlapping requests and aborts superseded fetches", async () => {
    const user = userEvent.setup();
    let resolveFirst!: (response: Response) => void;
    let firstSignal: AbortSignal | undefined;

    vi.spyOn(globalThis, "fetch")
      .mockImplementationOnce((_input, init) => {
        firstSignal = init?.signal ?? undefined;
        return new Promise<Response>((resolve) => {
          resolveFirst = resolve;
        });
      })
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            service: "notifyeer-api",
            status: "ok",
            timestamp: "2026-12-19T12:00:05.000Z",
            dependencies: { postgres: "ok", rabbitmq: "ok" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    render(
      <ApiHealthProvider pollIntervalMs={0}>
        <HealthHarness />
      </ApiHealthProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Refresh now" }));

    await waitFor(() => {
      expect(screen.getByTestId("health-status")).toHaveTextContent("healthy");
    });
    expect(firstSignal?.aborted).toBe(true);

    // Even if the superseded first fetch still resolves late with degraded data,
    // it must not overwrite the newer healthy status.
    await act(async () => {
      resolveFirst(
        new Response(
          JSON.stringify({
            service: "notifyeer-api",
            status: "degraded",
            timestamp: "2026-12-19T12:00:00.000Z",
            dependencies: { postgres: "ok", rabbitmq: "error" },
          }),
          { status: 503, headers: { "Content-Type": "application/json" } },
        ),
      );
    });

    expect(screen.getByTestId("health-status")).toHaveTextContent("healthy");
  });

  it("keeps isRefreshing true until the latest concurrent manual refresh completes", async () => {
    const user = userEvent.setup();
    let resolveManual1!: (response: Response) => void;
    let resolveManual2!: (response: Response) => void;

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            service: "notifyeer-api",
            status: "ok",
            timestamp: "2026-12-19T12:00:00.000Z",
            dependencies: { postgres: "ok", rabbitmq: "ok" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveManual1 = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveManual2 = resolve;
          }),
      );

    render(
      <ApiHealthProvider pollIntervalMs={0}>
        <HealthHarness />
      </ApiHealthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("health-status")).toHaveTextContent("healthy");
    });

    await user.click(screen.getByRole("button", { name: "Refresh now" }));
    await user.click(screen.getByRole("button", { name: "Refresh now" }));
    expect(screen.getByTestId("health-refreshing")).toHaveTextContent("true");

    // First manual refresh settles while second is still in flight
    await act(async () => {
      resolveManual1(
        new Response(
          JSON.stringify({
            service: "notifyeer-api",
            status: "ok",
            timestamp: "2026-12-19T12:00:01.000Z",
            dependencies: { postgres: "ok", rabbitmq: "ok" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
    });

    expect(screen.getByTestId("health-refreshing")).toHaveTextContent("true");

    // Second (latest) manual refresh settles -> now isRefreshing clears
    await act(async () => {
      resolveManual2(
        new Response(
          JSON.stringify({
            service: "notifyeer-api",
            status: "ok",
            timestamp: "2026-12-19T12:00:02.000Z",
            dependencies: { postgres: "ok", rabbitmq: "ok" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
    });

    expect(screen.getByTestId("health-refreshing")).toHaveTextContent("false");
  });

  it("aborts in-flight health fetch on unmount", () => {
    let activeSignal: AbortSignal | undefined;

    vi.spyOn(globalThis, "fetch").mockImplementationOnce((_input, init) => {
      activeSignal = init?.signal ?? undefined;
      return new Promise<Response>(() => {});
    });

    const { unmount } = render(
      <ApiHealthProvider pollIntervalMs={0}>
        <HealthHarness />
      </ApiHealthProvider>,
    );

    expect(activeSignal).toBeDefined();
    expect(activeSignal?.aborted).toBe(false);

    unmount();
    expect(activeSignal?.aborted).toBe(true);
  });
});
