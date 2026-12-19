import { describe, expect, it } from "vitest";
import { loadApiConfig } from "./config.js";

describe("loadApiConfig (covers: AC-8)", () => {
  const validSecret = "a-valid-jwt-secret-that-is-at-least-32-chars";

  it("parses valid environment variables and applies defaults", () => {
    const config = loadApiConfig({
      JWT_SECRET: validSecret,
    });

    expect(config.port).toBe(4000);
    expect(config.jwtSecret).toBe(validSecret);
    expect(config.jwtExpiresIn).toBe("24h");
  });

  it("rejects JWT_SECRET shorter than 32 characters", () => {
    expect(() =>
      loadApiConfig({
        JWT_SECRET: "too-short",
      }),
    ).toThrow(/JWT_SECRET/);
  });

  it("rejects invalid JWT_EXPIRES_IN duration strings", () => {
    expect(() =>
      loadApiConfig({
        JWT_SECRET: validSecret,
        JWT_EXPIRES_IN: "tomorrow",
      }),
    ).toThrow(/JWT_EXPIRES_IN/);
  });
});
