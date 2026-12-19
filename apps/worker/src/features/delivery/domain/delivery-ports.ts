import type { NotificationChannel, NotificationPriority } from "@notifyeer/shared";

export interface ClaimedDelivery {
  id: string;
  notificationId: string;
  userId: string;
  channel: NotificationChannel;
  recipientAddress: string;
  priority: NotificationPriority;
  attemptCount: number;
}

export interface NotificationPayload {
  id: string;
  title: string;
  body: string;
  priority: NotificationPriority;
}

export interface SimulatedDeliveryResult {
  providerResponse: Record<string, unknown>;
  durationMs: number;
}

export interface ChannelDeliveryAdapter {
  deliver(input: {
    delivery: ClaimedDelivery;
    notification: NotificationPayload;
  }): Promise<SimulatedDeliveryResult>;
}

export interface WorkerDeliveryRepository {
  exists(deliveryId: string): Promise<boolean>;
  claimQueuedDelivery(deliveryId: string): Promise<ClaimedDelivery | null>;
  findNotificationById(notificationId: string): Promise<NotificationPayload | null>;
  markSucceeded(input: {
    deliveryId: string;
    attemptNumber: number;
    channel: NotificationChannel;
    providerResponse: Record<string, unknown>;
    durationMs: number;
  }): Promise<void>;
  markFailed(input: {
    deliveryId: string;
    attemptNumber: number;
    channel: NotificationChannel;
    errorMessage: string;
    durationMs: number;
  }): Promise<void>;
}
