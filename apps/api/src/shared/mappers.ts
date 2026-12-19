import type { Delivery, DeliveryAttempt, Notification, Prisma, User } from "@notifyeer/db";
import type {
  DeliveryAttemptDto,
  DeliveryDetailDto,
  DeliveryDto,
  NotificationDto,
  NotificationSummaryDto,
  UserDto,
} from "@notifyeer/shared";

function toJsonRecord(value: Prisma.JsonValue | null): Record<string, unknown> | null {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export function toNotificationDto(notification: Notification): NotificationDto {
  return {
    id: notification.id,
    subjectId: notification.subjectId,
    createdByUserId: notification.createdByUserId,
    title: notification.title,
    body: notification.body,
    priority: notification.priority,
    metadata: toJsonRecord(notification.metadata),
    createdAt: notification.createdAt.toISOString(),
  };
}

export function toNotificationSummaryDto(notification: Notification): NotificationSummaryDto {
  return {
    id: notification.id,
    title: notification.title,
    body: notification.body,
    priority: notification.priority,
    metadata: toJsonRecord(notification.metadata),
    createdByUserId: notification.createdByUserId,
    createdAt: notification.createdAt.toISOString(),
  };
}

export function toDeliveryDto(delivery: Delivery): DeliveryDto {
  return {
    id: delivery.id,
    notificationId: delivery.notificationId,
    userId: delivery.userId,
    channel: delivery.channel,
    recipientAddress: delivery.recipientAddress,
    priority: delivery.priority,
    status: delivery.status,
    attemptCount: delivery.attemptCount,
    maxAttempts: delivery.maxAttempts,
    processingStartedAt: delivery.processingStartedAt?.toISOString() ?? null,
    heldUntil: delivery.heldUntil?.toISOString() ?? null,
    nextRetryAt: delivery.nextRetryAt?.toISOString() ?? null,
    sentAt: delivery.sentAt?.toISOString() ?? null,
    deadLetteredAt: delivery.deadLetteredAt?.toISOString() ?? null,
    lastError: delivery.lastError,
    createdAt: delivery.createdAt.toISOString(),
    updatedAt: delivery.updatedAt.toISOString(),
  };
}

export function toDeliveryDetailDto(
  delivery: Delivery,
  notification: Notification,
): DeliveryDetailDto {
  return {
    ...toDeliveryDto(delivery),
    notification: toNotificationSummaryDto(notification),
  };
}

export function toDeliveryAttemptDto(attempt: DeliveryAttempt): DeliveryAttemptDto {
  return {
    id: attempt.id,
    deliveryId: attempt.deliveryId,
    attemptNumber: attempt.attemptNumber,
    channel: attempt.channel,
    status: attempt.status,
    errorMessage: attempt.errorMessage,
    providerResponse: toJsonRecord(attempt.providerResponse),
    durationMs: attempt.durationMs,
    attemptedAt: attempt.attemptedAt.toISOString(),
  };
}
