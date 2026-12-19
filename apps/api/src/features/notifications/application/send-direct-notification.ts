import type { DirectNotificationRequest, DirectNotificationResponse } from "@notifyeer/shared";
import { NotFoundError, ServiceUnavailableError } from "../../../shared/errors.js";
import { resolveDeliveryTargets } from "../domain/channel-resolver.js";
import type {
  DeliveryPublisher,
  DirectNotificationRepository,
} from "../domain/notification-ports.js";

const MAX_ERROR_LENGTH = 1000;

function formatPublishError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return `Broker publish failed: ${raw}`.slice(0, MAX_ERROR_LENGTH);
}

export class SendDirectNotificationUseCase {
  constructor(
    private readonly repository: DirectNotificationRepository,
    private readonly publisher: DeliveryPublisher,
  ) {}

  async execute(input: {
    request: DirectNotificationRequest;
    createdByUserId: string;
    correlationId: string;
  }): Promise<DirectNotificationResponse> {
    const recipient = await this.repository.findRecipientWithPreferences(
      input.request.recipientUserId,
    );
    if (!recipient) {
      throw new NotFoundError("Recipient user not found");
    }

    const targets = resolveDeliveryTargets(recipient.email, recipient.preferences);

    const { notification, deliveries } =
      await this.repository.createDirectNotificationAndDeliveries({
        createdByUserId: input.createdByUserId,
        recipientUserId: recipient.id,
        title: input.request.title,
        body: input.request.body,
        priority: input.request.priority,
        metadata: input.request.metadata ?? null,
        targets,
      });

    const queuedDeliveryIds: string[] = [];

    for (let i = 0; i < deliveries.length; i += 1) {
      const delivery = deliveries[i];
      if (!delivery) continue;

      try {
        await this.publisher.publishDelivery({
          deliveryId: delivery.id,
          correlationId: input.correlationId,
          priority: delivery.priority,
        });
        queuedDeliveryIds.push(delivery.id);
      } catch (err) {
        const failedDeliveryIds = deliveries.slice(i).map((d) => d.id);
        const lastError = formatPublishError(err);
        await this.repository.markDeliveriesFailed(failedDeliveryIds, lastError);

        throw new ServiceUnavailableError("Failed to publish notification delivery to broker", {
          notificationId: notification.id,
          queuedDeliveryIds,
          failedDeliveryIds,
        });
      }
    }

    return { notification, deliveries };
  }
}
