import {
  type DeliveryDispatchMessage,
  NOTIFICATION_PRIORITY_WEIGHTS,
  type NotificationPriority,
} from "@notifyeer/shared";
import {
  type BrokerClient,
  DELIVERY_EXCHANGE,
  DELIVERY_ROUTING_KEY,
  publishConfirmed,
} from "@notifyeer/shared/amqp";
import type { DeliveryPublisher } from "../domain/notification-ports.js";

export class RabbitMqDeliveryPublisher implements DeliveryPublisher {
  constructor(private readonly broker: BrokerClient) {}

  async publishDelivery(input: {
    deliveryId: string;
    correlationId: string;
    priority: NotificationPriority;
  }): Promise<void> {
    const channel = this.broker.getChannel();
    if (!channel || !this.broker.isConnected()) {
      throw new Error("RabbitMQ channel is not connected");
    }

    const payload: DeliveryDispatchMessage = {
      deliveryId: input.deliveryId,
      correlationId: input.correlationId,
    };

    await publishConfirmed(channel, {
      exchange: DELIVERY_EXCHANGE,
      routingKey: DELIVERY_ROUTING_KEY,
      payload,
      priority: NOTIFICATION_PRIORITY_WEIGHTS[input.priority],
      correlationId: input.correlationId,
    });
  }
}
