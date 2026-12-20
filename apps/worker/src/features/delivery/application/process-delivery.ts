import type {
  ChannelDeliveryAdapter,
  SimulatedDeliveryResult,
  WorkerDeliveryRepository,
} from "../domain/delivery-ports.js";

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
  | {
      status: "persistence_error";
      deliveryId: string;
      attemptNumber: number;
      intendedStatus: "sent" | "failed";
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
      try {
        await this.repository.markFailed({
          deliveryId: claimed.id,
          attemptNumber: claimed.attemptCount,
          channel: claimed.channel,
          errorMessage,
          durationMs: 0,
        });
      } catch (persistErr) {
        return {
          status: "persistence_error",
          deliveryId: claimed.id,
          attemptNumber: claimed.attemptCount,
          intendedStatus: "failed",
          error: persistErr instanceof Error ? persistErr.message : String(persistErr),
        };
      }
      return {
        status: "failed",
        deliveryId: claimed.id,
        attemptNumber: claimed.attemptCount,
        durationMs: 0,
        error: errorMessage,
      };
    }

    const startedAt = performance.now();
    let deliveryResult: SimulatedDeliveryResult;
    try {
      deliveryResult = await this.adapter.deliver({ delivery: claimed, notification });
    } catch (adapterErr) {
      const durationMs = Math.max(0, Math.round(performance.now() - startedAt));
      const rawMessage = adapterErr instanceof Error ? adapterErr.message : String(adapterErr);
      const errorMessage = rawMessage.slice(0, MAX_ERROR_MESSAGE_LENGTH);

      try {
        await this.repository.markFailed({
          deliveryId: claimed.id,
          attemptNumber: claimed.attemptCount,
          channel: claimed.channel,
          errorMessage,
          durationMs,
        });
      } catch (persistErr) {
        return {
          status: "persistence_error",
          deliveryId: claimed.id,
          attemptNumber: claimed.attemptCount,
          intendedStatus: "failed",
          error: persistErr instanceof Error ? persistErr.message : String(persistErr),
        };
      }

      return {
        status: "failed",
        deliveryId: claimed.id,
        attemptNumber: claimed.attemptCount,
        durationMs,
        error: errorMessage,
      };
    }

    try {
      await this.repository.markSucceeded({
        deliveryId: claimed.id,
        attemptNumber: claimed.attemptCount,
        channel: claimed.channel,
        providerResponse: deliveryResult.providerResponse,
        durationMs: deliveryResult.durationMs,
      });
    } catch (persistErr) {
      return {
        status: "persistence_error",
        deliveryId: claimed.id,
        attemptNumber: claimed.attemptCount,
        intendedStatus: "sent",
        error: persistErr instanceof Error ? persistErr.message : String(persistErr),
      };
    }

    return {
      status: "sent",
      deliveryId: claimed.id,
      attemptNumber: claimed.attemptCount,
      durationMs: deliveryResult.durationMs,
    };
  }
}
