import { Prisma, type PrismaClient } from "@notifyeer/db";
import type { DeliveryDto, NotificationDto, NotificationPriority } from "@notifyeer/shared";
import { toDeliveryDto, toNotificationDto } from "../../../shared/mappers.js";
import type { DeliveryTarget } from "../domain/channel-resolver.js";
import type {
  DirectNotificationRepository,
  RecipientWithPreferences,
} from "../domain/notification-ports.js";

export class PrismaNotificationRepository implements DirectNotificationRepository {
  constructor(private readonly db: PrismaClient) {}

  async findRecipientWithPreferences(userId: string): Promise<RecipientWithPreferences | null> {
    const user = await this.db.user.findUnique({
      where: { id: userId },
      include: { channelPreferences: true },
    });
    if (!user) return null;

    return {
      id: user.id,
      email: user.email,
      preferences: user.channelPreferences.map((pref) => ({
        channel: pref.channel,
        enabled: pref.enabled,
        address: pref.address,
      })),
    };
  }

  async createDirectNotificationAndDeliveries(input: {
    createdByUserId: string;
    recipientUserId: string;
    title: string;
    body: string;
    priority: NotificationPriority;
    metadata: Record<string, unknown> | null;
    targets: DeliveryTarget[];
  }): Promise<{ notification: NotificationDto; deliveries: DeliveryDto[] }> {
    const result = await this.db.$transaction(async (tx) => {
      const notification = await tx.notification.create({
        data: {
          subjectId: null,
          createdByUserId: input.createdByUserId,
          title: input.title,
          body: input.body,
          priority: input.priority,
          metadata:
            input.metadata === null ? Prisma.DbNull : (input.metadata as Prisma.InputJsonValue),
        },
      });

      const deliveries = await Promise.all(
        input.targets.map((target) =>
          tx.delivery.create({
            data: {
              notificationId: notification.id,
              userId: input.recipientUserId,
              channel: target.channel,
              recipientAddress: target.recipientAddress,
              priority: input.priority,
              status: "queued",
            },
          }),
        ),
      );

      return { notification, deliveries };
    });

    return {
      notification: toNotificationDto(result.notification),
      deliveries: result.deliveries.map(toDeliveryDto),
    };
  }

  async markDeliveriesFailed(deliveryIds: string[], lastError: string): Promise<void> {
    if (deliveryIds.length === 0) return;
    await this.db.delivery.updateMany({
      where: { id: { in: deliveryIds } },
      data: {
        status: "failed",
        lastError,
      },
    });
  }
}
