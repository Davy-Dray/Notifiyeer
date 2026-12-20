import { describe, expect, it } from "vitest";
import { resolveDeliveryTargets } from "./channel-resolver.js";

describe("resolveDeliveryTargets (AC-3)", () => {
  it("resolves enabled channels in deterministic email, sms, push order", () => {
    const targets = resolveDeliveryTargets("alice@notifyeer.local", [
      { channel: "push", enabled: true, address: "expo-token-123" },
      { channel: "sms", enabled: true, address: "+15550001111" },
      { channel: "email", enabled: true, address: "alerts@alice.dev" },
    ]);

    expect(targets).toEqual([
      { channel: "email", recipientAddress: "alerts@alice.dev" },
      { channel: "sms", recipientAddress: "+15550001111" },
      { channel: "push", recipientAddress: "expo-token-123" },
    ]);
  });

  it("falls back to user.email when email preference address is null or whitespace", () => {
    const targetsNull = resolveDeliveryTargets("alice@notifyeer.local", [
      { channel: "email", enabled: true, address: null },
    ]);
    const targetsBlank = resolveDeliveryTargets("alice@notifyeer.local", [
      { channel: "email", enabled: true, address: "   " },
    ]);

    expect(targetsNull).toEqual([{ channel: "email", recipientAddress: "alice@notifyeer.local" }]);
    expect(targetsBlank).toEqual([{ channel: "email", recipientAddress: "alice@notifyeer.local" }]);
  });

  it("skips enabled sms or push preferences when address is null or blank", () => {
    const targets = resolveDeliveryTargets("alice@notifyeer.local", [
      { channel: "email", enabled: true, address: null },
      { channel: "sms", enabled: true, address: "   " },
      { channel: "push", enabled: true, address: null },
    ]);

    expect(targets).toEqual([{ channel: "email", recipientAddress: "alice@notifyeer.local" }]);
  });

  it("falls back to a single email delivery when all channels are disabled or undeliverable", () => {
    const targets = resolveDeliveryTargets("bob@notifyeer.local", [
      { channel: "email", enabled: false, address: "bob@notifyeer.local" },
      { channel: "sms", enabled: true, address: "" },
      { channel: "push", enabled: false, address: null },
    ]);

    expect(targets).toEqual([{ channel: "email", recipientAddress: "bob@notifyeer.local" }]);
  });
});
