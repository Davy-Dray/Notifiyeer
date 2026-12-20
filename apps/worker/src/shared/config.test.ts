import { describe, expect, it } from "vitest";
import { loadWorkerConfig } from "./config.js";

describe("loadWorkerConfig (covers: AC-8)", () => {
  it("applies safe defaults for delay and prefetch", () => {
    const config = loadWorkerConfig({});
    expect(config.healthPort).toBe(4001);
    expect(config.simulatedDeliveryDelayMs).toBe(0);
    expect(config.prefetch).toBe(10);
  });

  it("rejects negative SIMULATED_DELIVERY_DELAY_MS", () => {
    expect(() =>
      loadWorkerConfig({
        SIMULATED_DELIVERY_DELAY_MS: "-5",
      }),
    ).toThrow(/SIMULATED_DELIVERY_DELAY_MS/);
  });
});
