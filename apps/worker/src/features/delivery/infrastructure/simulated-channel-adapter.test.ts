import { describe, expect, it } from "vitest";
import { SimulatedChannelAdapter } from "./simulated-channel-adapter.js";

describe("SimulatedChannelAdapter (covers: AC-5)", () => {
  it("returns structured simulated providerResponse and non-negative durationMs", async () => {
    const adapter = new SimulatedChannelAdapter(0);
    const result = await adapter.deliver({
      delivery: {
        id: "11111111-1111-4111-8111-111111111111",
        notificationId: "22222222-2222-4222-8222-222222222222",
        userId: "33333333-3333-4333-8333-333333333333",
        channel: "sms",
        recipientAddress: "+15551234567",
        priority: "urgent",
        attemptCount: 1,
      },
      notification: {
        id: "22222222-2222-4222-8222-222222222222",
        title: "Urgent",
        body: "Test body",
        priority: "urgent",
      },
    });

    expect(result.durationMs).toBeGreaterThanOrEqual(0);
    expect(result.providerResponse.simulated).toBe(true);
    expect(result.providerResponse.adapter).toBe("simulated-sms");
    expect(result.providerResponse.recipient).toBe("+15551234567");
    expect(String(result.providerResponse.messageId)).toMatch(/^sim_/);
    expect(typeof result.providerResponse.deliveredAt).toBe("string");
  });
});
