import { describe, expect, it } from "vitest";
import type {
  ChannelDeliveryAdapter,
  ClaimedDelivery,
  WorkerDeliveryRepository,
} from "../domain/delivery-ports.js";
import { ProcessDeliveryUseCase } from "./process-delivery.js";

const BASE_CLAIMED: ClaimedDelivery = {
  id: "11111111-1111-4111-8111-111111111111",
  notificationId: "22222222-2222-4222-8222-222222222222",
  userId: "33333333-3333-4333-8333-333333333333",
  channel: "email",
  recipientAddress: "alice@notifyeer.local",
  priority: "normal",
  attemptCount: 1,
};

describe("ProcessDeliveryUseCase (AC-5)", () => {
  it("claims queued delivery, runs adapter, and records succeeded attempt with claimed attemptNumber", async () => {
    const succeededCalls: unknown[] = [];
    const repo: WorkerDeliveryRepository = {
      exists: async () => true,
      claimQueuedDelivery: async () => BASE_CLAIMED,
      findNotificationById: async () => ({
        id: BASE_CLAIMED.notificationId,
        title: "Welcome",
        body: "Hello Alice",
        priority: "normal",
      }),
      markSucceeded: async (input) => {
        succeededCalls.push(input);
      },
      markFailed: async () => {
        throw new Error("should not fail");
      },
    };
    const adapter: ChannelDeliveryAdapter = {
      deliver: async () => ({
        durationMs: 12,
        providerResponse: { simulated: true, adapter: "simulated-email" },
      }),
    };

    const useCase = new ProcessDeliveryUseCase(repo, adapter);
    const result = await useCase.execute({
      deliveryId: BASE_CLAIMED.id,
      correlationId: "44444444-4444-4444-8444-444444444444",
    });

    expect(result).toEqual({
      status: "sent",
      deliveryId: BASE_CLAIMED.id,
      attemptNumber: 1,
      durationMs: 12,
    });
    expect(succeededCalls).toHaveLength(1);
  });

  it("skips idempotently when delivery was already claimed or sent", async () => {
    let adapterCalled = false;
    const repo: WorkerDeliveryRepository = {
      exists: async () => true,
      claimQueuedDelivery: async () => null,
      findNotificationById: async () => null,
      markSucceeded: async () => {},
      markFailed: async () => {},
    };
    const adapter: ChannelDeliveryAdapter = {
      deliver: async () => {
        adapterCalled = true;
        return { durationMs: 0, providerResponse: {} };
      },
    };

    const useCase = new ProcessDeliveryUseCase(repo, adapter);
    const result = await useCase.execute({
      deliveryId: BASE_CLAIMED.id,
      correlationId: "44444444-4444-4444-8444-444444444444",
    });

    expect(result).toEqual({ status: "already_processed", deliveryId: BASE_CLAIMED.id });
    expect(adapterCalled).toBe(false);
  });

  it("returns not_found when delivery does not exist", async () => {
    const repo: WorkerDeliveryRepository = {
      exists: async () => false,
      claimQueuedDelivery: async () => null,
      findNotificationById: async () => null,
      markSucceeded: async () => {},
      markFailed: async () => {},
    };
    const adapter: ChannelDeliveryAdapter = {
      deliver: async () => ({ durationMs: 0, providerResponse: {} }),
    };

    const useCase = new ProcessDeliveryUseCase(repo, adapter);
    const result = await useCase.execute({
      deliveryId: BASE_CLAIMED.id,
      correlationId: "44444444-4444-4444-8444-444444444444",
    });

    expect(result).toEqual({ status: "not_found", deliveryId: BASE_CLAIMED.id });
  });

  it("marks delivery failed when adapter throws", async () => {
    const failedCalls: Array<{ errorMessage: string; attemptNumber: number }> = [];
    const repo: WorkerDeliveryRepository = {
      exists: async () => true,
      claimQueuedDelivery: async () => BASE_CLAIMED,
      findNotificationById: async () => ({
        id: BASE_CLAIMED.notificationId,
        title: "Welcome",
        body: "Hello Alice",
        priority: "normal",
      }),
      markSucceeded: async () => {},
      markFailed: async (input) => {
        failedCalls.push({
          errorMessage: input.errorMessage,
          attemptNumber: input.attemptNumber,
        });
      },
    };
    const adapter: ChannelDeliveryAdapter = {
      deliver: async () => {
        throw new Error("Simulated transport timeout");
      },
    };

    const useCase = new ProcessDeliveryUseCase(repo, adapter);
    const result = await useCase.execute({
      deliveryId: BASE_CLAIMED.id,
      correlationId: "44444444-4444-4444-8444-444444444444",
    });

    expect(result.status).toBe("failed");
    expect(failedCalls).toEqual([
      { errorMessage: "Simulated transport timeout", attemptNumber: 1 },
    ]);
  });

  it("does not call markFailed when markSucceeded throws a persistence error after adapter success", async () => {
    let markFailedCalled = false;
    const repo: WorkerDeliveryRepository = {
      exists: async () => true,
      claimQueuedDelivery: async () => BASE_CLAIMED,
      findNotificationById: async () => ({
        id: BASE_CLAIMED.notificationId,
        title: "Welcome",
        body: "Hello Alice",
        priority: "normal",
      }),
      markSucceeded: async () => {
        throw new Error("DB connection lost during commit");
      },
      markFailed: async () => {
        markFailedCalled = true;
      },
    };
    const adapter: ChannelDeliveryAdapter = {
      deliver: async () => ({
        durationMs: 10,
        providerResponse: { simulated: true },
      }),
    };

    const useCase = new ProcessDeliveryUseCase(repo, adapter);
    const result = await useCase.execute({
      deliveryId: BASE_CLAIMED.id,
      correlationId: "44444444-4444-4444-8444-444444444444",
    });

    expect(markFailedCalled).toBe(false);
    expect(result).toEqual({
      status: "persistence_error",
      deliveryId: BASE_CLAIMED.id,
      attemptNumber: 1,
      intendedStatus: "sent",
      error: "DB connection lost during commit",
    });
  });
});
