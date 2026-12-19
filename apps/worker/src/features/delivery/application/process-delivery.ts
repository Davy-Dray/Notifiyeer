import type { ChannelDeliveryAdapter, WorkerDeliveryRepository } from "../domain/delivery-ports.js";

const MAX_ERROR_MESSAGE_LENGTH = 1000;

export type ProcessDeliveryOutcome =
  | { status: "sent"; deliveryId: string; attemptNumber: number; durationMs: number }
  | {
      status: "failed";
      deliveryId: string;
      attemptNumber: number;
      durationMs: number;
      error: string;
    }
  | { status: "already_processed"; deliveryId: string }
  | { status: "not_found"; deliveryId: string };

export class ProcessDeliveryUseCase {
  constructor(
    private readonly repository: WorkerDeliveryRepository,
    private readonly adapter: ChannelDeliveryAdapter,
  ) {}

  async execute(input: {
    deliveryId: string;
    correlationId: string;
  }): Promise<ProcessDeliveryOutcome> {
    const claimed = await this.repository.claimQueuedDelivery(input.deliveryId);
    if (!claimed) {
      const exists = await this.repository.exists(input.deliveryId);
      if (!exists) {
        return { status: "not_found", deliveryId: input.deliveryId };
      }
      return { status: "already_processed", deliveryId: input.deliveryId };
    }

    const notification = await this.repository.findNotificationById(claimed.notificationId);
    if (!notification) {
      const errorMessage = "Parent notification not found";
      await this.repository.markFailed({
        deliveryId: claimed.id,
        attemptNumber: claimed.attemptCount,
        channel: claimed.channel,
        errorMessage,
        durationMs: 0,
      });
      return {
        status: "failed",
        deliveryId: claimed.id,
        attemptNumber: claimed.attemptCount,
        durationMs: 0,
        error: errorMessage,
      };
    }

    const startedAt = performance.now();
    try {
      const result = await this.adapter.deliver({ delivery: claimed, notification });
      await this.repository.markSucceeded({
        deliveryId: claimed.id,
        attemptNumber: claimed.attemptCount,
        channel: claimed.channel,
        providerResponse: result.providerResponse,
        durationMs: result.durationMs,
      });
      return {
        status: "sent",
        deliveryId: claimed.id,
        attemptNumber: claimed.attemptCount,
        durationMs: result.durationMs,
      };
    } catch (err) {
      const durationMs = Math.max(0, Math.round(performance.now() - startedAt));
      const rawMessage = err instanceof Error ? err.message : String(err);
      const errorMessage = rawMessage.slice(0, MAX_ERROR_MESSAGE_LENGTH);

      await this.repository.markFailed({
        deliveryId: claimed.id,
        attemptNumber: claimed.attemptCount,
        channel: claimed.channel,
        errorMessage,
        durationMs,
      });
      return {
        status: "failed",
        deliveryId: claimed.id,
        attemptNumber: claimed.attemptCount,
        durationMs,
        error: errorMessage,
      };
    }
  }
}
