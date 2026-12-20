import { Prisma, type PrismaClient } from "@notifyeer/db";
import type { NotificationChannel } from "@notifyeer/shared";
import type {
  ClaimedDelivery,
  NotificationPayload,
  WorkerDeliveryRepository,
} from "../domain/delivery-ports.js";

export class PrismaWorkerDeliveryRepository implements WorkerDeliveryRepository {
  constructor(private readonly db: PrismaClient) {}

  async exists(deliveryId: string): Promise<boolean> {
    const found = await this.db.delivery.findUnique({
      where: { id: deliveryId },
      select: { id: true },
    });
    return found !== null;
  }

  async claimQueuedDelivery(deliveryId: string): Promise<ClaimedDelivery | null> {
    const claimed = await this.db.delivery.updateManyAndReturn({
      where: {
        id: deliveryId,
        status: "queued",
      },
      data: {
        status: "processing",
        processingStartedAt: new Date(),
        attemptCount: { increment: 1 },
      },
    });

    const row = claimed[0];
    if (!row) return null;

    return {
      id: row.id,
      notificationId: row.notificationId,
      userId: row.userId,
      channel: row.channel,
      recipientAddress: row.recipientAddress,
      priority: row.priority,
      attemptCount: row.attemptCount,
    };
  }

  async findNotificationById(notificationId: string): Promise<NotificationPayload | null> {
    const notification = await this.db.notification.findUnique({
      where: { id: notificationId },
      select: {
        id: true,
        title: true,
        body: true,
        priority: true,
      },
    });
    return notification;
  }

  async markSucceeded(input: {
    deliveryId: string;
    attemptNumber: number;
    channel: NotificationChannel;
    providerResponse: Record<string, unknown>;
    durationMs: number;
  }): Promise<void> {
    await this.db.$transaction(async (tx) => {
      await tx.deliveryAttempt.create({
        data: {
          deliveryId: input.deliveryId,
          attemptNumber: input.attemptNumber,
          channel: input.channel,
          status: "succeeded",
          errorMessage: null,
          providerResponse: input.providerResponse as Prisma.InputJsonValue,
          durationMs: input.durationMs,
        },
      });

      await tx.delivery.update({
        where: { id: input.deliveryId },
        data: {
          status: "sent",
          sentAt: new Date(),
          lastError: null,
        },
      });
    });
  }

  async markFailed(input: {
    deliveryId: string;
    attemptNumber: number;
    channel: NotificationChannel;
    errorMessage: string;
    durationMs: number;
  }): Promise<void> {
    await this.db.$transaction(async (tx) => {
      await tx.deliveryAttempt.create({
        data: {
          deliveryId: input.deliveryId,
          attemptNumber: input.attemptNumber,
          channel: input.channel,
          status: "failed",
          errorMessage: input.errorMessage,
          providerResponse: Prisma.DbNull,
          durationMs: input.durationMs,
        },
      });

      await tx.delivery.update({
        where: { id: input.deliveryId },
        data: {
          status: "failed",
          lastError: input.errorMessage,
        },
      });
    });
  }
}
