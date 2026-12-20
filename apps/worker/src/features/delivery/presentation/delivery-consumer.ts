import { DeliveryDispatchMessageSchema } from "@notifyeer/shared";
import {
  assertDeliveryTopology,
  type ConfirmChannel,
  type ConsumeMessage,
  DELIVERY_QUEUE,
} from "@notifyeer/shared/amqp";
import type { Logger } from "@notifyeer/shared/logger";
import type { ProcessDeliveryUseCase } from "../application/process-delivery.js";

function safeAck(channel: ConfirmChannel, msg: ConsumeMessage, logger: Logger): void {
  try {
    channel.ack(msg);
  } catch (err) {
    logger.warn({ err }, "Failed to ack RabbitMQ message; channel may have closed");
  }
}

function safeNack(
  channel: ConfirmChannel,
  msg: ConsumeMessage,
  requeue: boolean,
  logger: Logger,
): void {
  try {
    channel.nack(msg, false, requeue);
  } catch (err) {
    logger.warn({ err, requeue }, "Failed to nack RabbitMQ message; channel may have closed");
  }
}

export async function startDeliveryConsumer(
  channel: ConfirmChannel,
  useCase: ProcessDeliveryUseCase,
  logger: Logger,
): Promise<string> {
  await assertDeliveryTopology(channel);

  const { consumerTag } = await channel.consume(
    DELIVERY_QUEUE,
    (msg: ConsumeMessage | null) => {
      if (!msg) return;

      void (async () => {
        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(msg.content.toString("utf8"));
        } catch (err) {
          logger.error({ err }, "Malformed JSON delivery message; rejecting without requeue");
          safeNack(channel, msg, false, logger);
          return;
        }

        const parsed = DeliveryDispatchMessageSchema.safeParse(parsedJson);
        if (!parsed.success) {
          logger.error(
            { issues: parsed.error.issues },
            "Invalid delivery message schema; rejecting without requeue",
          );
          safeNack(channel, msg, false, logger);
          return;
        }

        const { deliveryId, correlationId } = parsed.data;
        try {
          const outcome = await useCase.execute({ deliveryId, correlationId });

          switch (outcome.status) {
            case "sent":
              logger.info(
                {
                  correlationId,
                  deliveryId,
                  attemptNumber: outcome.attemptNumber,
                  durationMs: outcome.durationMs,
                },
                "Delivery completed via simulated channel",
              );
              break;
            case "failed":
              logger.warn(
                {
                  correlationId,
                  deliveryId,
                  attemptNumber: outcome.attemptNumber,
                  durationMs: outcome.durationMs,
                  error: outcome.error,
                },
                "Delivery failed during adapter execution",
              );
              break;
            case "persistence_error":
              logger.error(
                {
                  correlationId,
                  deliveryId,
                  attemptNumber: outcome.attemptNumber,
                  intendedStatus: outcome.intendedStatus,
                  error: outcome.error,
                },
                "Delivery claimed but failed to persist final status; acking to avoid requeue loop (awaits stale claim recovery)",
              );
              break;
            case "already_processed":
              logger.info(
                { correlationId, deliveryId },
                "Delivery already claimed or processed; acking idempotently",
              );
              break;
            case "not_found":
              logger.warn(
                { correlationId, deliveryId },
                "Delivery ID not found in database; acking message",
              );
              break;
          }

          safeAck(channel, msg, logger);
        } catch (err) {
          logger.error(
            { err, correlationId, deliveryId },
            "Transient error before delivery claim; requeuing message",
          );
          safeNack(channel, msg, true, logger);
        }
      })().catch((err) => {
        logger.error({ err }, "Unexpected error in delivery consumer callback");
      });
    },
    { noAck: false },
  );

  logger.info({ queue: DELIVERY_QUEUE, consumerTag }, "Delivery consumer started");
  return consumerTag;
}
