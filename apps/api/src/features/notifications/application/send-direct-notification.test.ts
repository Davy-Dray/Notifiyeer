import type { DeliveryDto, NotificationDto } from "@notifyeer/shared";
import { describe, expect, it } from "vitest";
import { NotFoundError, ServiceUnavailableError } from "../../../shared/errors.js";
import type {
  DeliveryPublisher,
  DirectNotificationRepository,
} from "../domain/notification-ports.js";
import { SendDirectNotificationUseCase } from "./send-direct-notification.js";

function makeDelivery(id: string, channel: "email" | "sms" | "push"): DeliveryDto {
  const now = new Date().toISOString();
  return {
    id,
    notificationId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    userId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    channel,
    recipientAddress: channel === "email" ? "alice@notifyeer.local" : "+15551234567",
    priority: "high",
    status: "queued",
    attemptCount: 0,
    maxAttempts: 3,
    processingStartedAt: null,
    heldUntil: null,
    nextRetryAt: null,
    sentAt: null,
    deadLetteredAt: null,
    lastError: null,
    createdAt: now,
    updatedAt: now,
  };
}

describe("SendDirectNotificationUseCase (AC-3, AC-4)", () => {
  it("throws NotFoundError when recipient does not exist", async () => {
    const repo: DirectNotificationRepository = {
      findRecipientWithPreferences: async () => null,
      createDirectNotificationAndDeliveries: async () => {
        throw new Error("should not be called");
      },
      markDeliveriesFailed: async () => {},
    };
    const publisher: DeliveryPublisher = {
      publishDelivery: async () => {},
    };

    const useCase = new SendDirectNotificationUseCase(repo, publisher);
    await expect(
      useCase.execute({
        request: {
          recipientUserId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          title: "Hello",
          body: "World",
          priority: "normal",
        },
        createdByUserId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        correlationId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("marks only unpublished deliveries failed and returns 503 details on partial broker failure", async () => {
    const d1 = makeDelivery("11111111-1111-4111-8111-111111111111", "email");
    const d2 = makeDelivery("22222222-2222-4222-8222-222222222222", "sms");
    const notification: NotificationDto = {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      subjectId: null,
      createdByUserId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      title: "Outage",
      body: "Check status",
      priority: "high",
      metadata: null,
      createdAt: new Date().toISOString(),
    };

    const markedFailed: { ids: string[]; error: string }[] = [];
    const repo: DirectNotificationRepository = {
      findRecipientWithPreferences: async () => ({
        id: d1.userId,
        email: "alice@notifyeer.local",
        preferences: [
          { channel: "email", enabled: true, address: "alice@notifyeer.local" },
          { channel: "sms", enabled: true, address: "+15551234567" },
        ],
      }),
      createDirectNotificationAndDeliveries: async () => ({
        notification,
        deliveries: [d1, d2],
      }),
      markDeliveriesFailed: async (ids, lastError) => {
        markedFailed.push({ ids, error: lastError });
      },
    };

    let calls = 0;
    const publisher: DeliveryPublisher = {
      publishDelivery: async () => {
        calls += 1;
        if (calls === 2) {
          throw new Error("Channel closed");
        }
      },
    };

    const useCase = new SendDirectNotificationUseCase(repo, publisher);
    await expect(
      useCase.execute({
        request: {
          recipientUserId: d1.userId,
          title: "Outage",
          body: "Check status",
          priority: "high",
        },
        createdByUserId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        correlationId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      }),
    ).rejects.toMatchObject({
      statusCode: 503,
      code: "SERVICE_UNAVAILABLE",
      details: {
        notificationId: notification.id,
        queuedDeliveryIds: [d1.id],
        failedDeliveryIds: [d2.id],
      },
    });

    expect(markedFailed).toHaveLength(1);
    expect(markedFailed[0]?.ids).toEqual([d2.id]);
    expect(markedFailed[0]?.error).toContain("Channel closed");

    // Verify instanceof check
    try {
      await useCase.execute({
        request: {
          recipientUserId: d1.userId,
          title: "Outage",
          body: "Check status",
          priority: "high",
        },
        createdByUserId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        correlationId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      });
    } catch (err) {
      expect(err).toBeInstanceOf(ServiceUnavailableError);
    }
  });
});
