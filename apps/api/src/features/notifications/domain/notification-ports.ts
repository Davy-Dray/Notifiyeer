import type { DeliveryDto, NotificationDto, NotificationPriority } from "@notifyeer/shared";
import type { ChannelPreferenceInput, DeliveryTarget } from "./channel-resolver.js";

export interface RecipientWithPreferences {
  id: string;
  email: string;
  preferences: ChannelPreferenceInput[];
}

export interface DirectNotificationRepository {
  findRecipientWithPreferences(userId: string): Promise<RecipientWithPreferences | null>;
  createDirectNotificationAndDeliveries(input: {
    createdByUserId: string;
    recipientUserId: string;
    title: string;
    body: string;
    priority: NotificationPriority;
    metadata: Record<string, unknown> | null;
    targets: DeliveryTarget[];
  }): Promise<{ notification: NotificationDto; deliveries: DeliveryDto[] }>;
  markDeliveriesFailed(deliveryIds: string[], lastError: string): Promise<void>;
}

export interface DeliveryPublisher {
  publishDelivery(input: {
    deliveryId: string;
    correlationId: string;
    priority: NotificationPriority;
  }): Promise<void>;
}
