import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiClientError,
  clearStoredToken,
  listDeliveriesRequest,
  loginRequest,
  registerRequest,
  setStoredToken,
  setUnauthorizedHandler,
} from "./api-client";

describe("api-client (covers: AC-7)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    setUnauthorizedHandler(null);
    clearStoredToken();
  });

  it("attaches Authorization Bearer header and triggers unauthorized handler on protected 401", async () => {
    setStoredToken("stale-jwt");
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: "UNAUTHORIZED", message: "Token expired" },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      ),
    );

    await expect(listDeliveriesRequest({ limit: 10 })).rejects.toBeInstanceOf(ApiClientError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    const callInit = fetchSpy.mock.calls[0]?.[1];
    expect((callInit?.headers as Record<string, string>)?.Authorization).toBe("Bearer stale-jwt");
  });

  it("does not trigger unauthorized handler on /auth/login or /auth/register 401 responses", async () => {
    setStoredToken("existing-jwt");
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: "UNAUTHORIZED", message: "Invalid email or password" },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      ),
    );

    await expect(
      loginRequest({ email: "admin@notifyeer.local", password: "wrong" }),
    ).rejects.toBeInstanceOf(ApiClientError);
    await expect(
      registerRequest({
        email: "new@notifyeer.local",
        password: "Password123!",
        displayName: "New",
      }),
    ).rejects.toBeInstanceOf(ApiClientError);

    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
