import type {
  ChannelDeliveryAdapter,
  ClaimedDelivery,
  NotificationPayload,
  SimulatedDeliveryResult,
} from "../domain/delivery-ports.js";

export class SimulatedChannelAdapter implements ChannelDeliveryAdapter {
  constructor(private readonly delayMs: number) {}

  async deliver(input: {
    delivery: ClaimedDelivery;
    notification: NotificationPayload;
  }): Promise<SimulatedDeliveryResult> {
    const startedAt = performance.now();

    if (this.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    }

    const durationMs = Math.max(0, Math.round(performance.now() - startedAt));

    return {
      durationMs,
      providerResponse: {
        simulated: true,
        adapter: `simulated-${input.delivery.channel}`,
        recipient: input.delivery.recipientAddress,
        messageId: `sim_${crypto.randomUUID()}`,
        deliveredAt: new Date().toISOString(),
      },
    };
  }
}
