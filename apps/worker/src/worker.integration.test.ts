import { checkDatabaseHealth, prisma } from "@notifyeer/db";
import {
  assertDeliveryTopology,
  createBrokerClient,
  DELIVERY_EXCHANGE,
  DELIVERY_ROUTING_KEY,
  publishConfirmed,
} from "@notifyeer/shared/amqp";
import { createLogger } from "@notifyeer/shared/logger";
import { afterAll, describe, expect, it } from "vitest";
import { ProcessDeliveryUseCase } from "./features/delivery/application/process-delivery.js";
import type { ChannelDeliveryAdapter } from "./features/delivery/domain/delivery-ports.js";
import { PrismaWorkerDeliveryRepository } from "./features/delivery/infrastructure/prisma-worker-delivery-repository.js";
import { SimulatedChannelAdapter } from "./features/delivery/infrastructure/simulated-channel-adapter.js";

const RABBIT_URL = process.env.RABBITMQ_URL ?? "amqp://notifyeer:notifyeer_dev@localhost:5672";
const dbAvailable = await checkDatabaseHealth();
const probeLogger = createLogger("worker-int-probe");
const probeBroker = createBrokerClient(RABBIT_URL, probeLogger, { prefetch: 0 });
let rabbitAvailable = false;
try {
  await probeBroker.connect();
  rabbitAvailable = true;
} catch {
  rabbitAvailable = false;
} finally {
  await probeBroker.close();
}

describe.skipIf(!dbAvailable)("Worker PostgreSQL and RabbitMQ integration (covers: AC-5)", () => {
  const createdUserIds: string[] = [];

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  });

  async function seedQueuedDelivery(emailSuffix: string) {
    const user = await prisma.user.create({
      data: {
        email: `worker-int-${emailSuffix}-${Date.now()}@notifyeer.local`,
        passwordHash: "not-used-in-worker-test",
        displayName: "Worker Integration User",
        role: "member",
      },
    });
    createdUserIds.push(user.id);

    const notification = await prisma.notification.create({
      data: {
        createdByUserId: user.id,
        title: "Worker integration test",
        body: "Testing atomic claim and transactional completion",
        priority: "high",
      },
    });

    const delivery = await prisma.delivery.create({
      data: {
        notificationId: notification.id,
        userId: user.id,
        channel: "email",
        recipientAddress: user.email,
        priority: "high",
        status: "queued",
      },
    });

    return { user, notification, delivery };
  }

  it("atomically claims queued delivery, writes succeeded attempt, and skips duplicate redelivery idempotently", async () => {
    const { delivery } = await seedQueuedDelivery("idempotent");
    const repo = new PrismaWorkerDeliveryRepository(prisma);
    const useCase = new ProcessDeliveryUseCase(repo, new SimulatedChannelAdapter(0));
    const correlationId = crypto.randomUUID();

    // First execution claims queued -> processing -> sent
    const first = await useCase.execute({ deliveryId: delivery.id, correlationId });
    expect(first.status).toBe("sent");

    // Second execution (duplicate redelivery) must skip idempotently
    const second = await useCase.execute({ deliveryId: delivery.id, correlationId });
    expect(second).toEqual({ status: "already_processed", deliveryId: delivery.id });

    const updated = await prisma.delivery.findUnique({
      where: { id: delivery.id },
      include: { attempts: true },
    });
    expect(updated?.status).toBe("sent");
    expect(updated?.attemptCount).toBe(1);
    expect(updated?.sentAt).not.toBeNull();
    expect(updated?.attempts).toHaveLength(1);
    expect(updated?.attempts[0]?.attemptNumber).toBe(1);
    expect(updated?.attempts[0]?.status).toBe("succeeded");
  });

  it("transactionally records failed attempt and delivery lastError when adapter throws", async () => {
    const { delivery } = await seedQueuedDelivery("failure");
    const repo = new PrismaWorkerDeliveryRepository(prisma);
    const failingAdapter: ChannelDeliveryAdapter = {
      deliver: async () => {
        throw new Error("Simulated provider 502");
      },
    };
    const useCase = new ProcessDeliveryUseCase(repo, failingAdapter);

    const result = await useCase.execute({
      deliveryId: delivery.id,
      correlationId: crypto.randomUUID(),
    });
    expect(result.status).toBe("failed");

    const updated = await prisma.delivery.findUnique({
      where: { id: delivery.id },
      include: { attempts: true },
    });
    expect(updated?.status).toBe("failed");
    expect(updated?.lastError).toBe("Simulated provider 502");
    expect(updated?.attempts).toHaveLength(1);
    expect(updated?.attempts[0]?.status).toBe("failed");
    expect(updated?.attempts[0]?.providerResponse).toBeNull();
  });

  it("returns not_found for an unknown deliveryId", async () => {
    const repo = new PrismaWorkerDeliveryRepository(prisma);
    const useCase = new ProcessDeliveryUseCase(repo, new SimulatedChannelAdapter(0));
    const missingId = crypto.randomUUID();

    const result = await useCase.execute({
      deliveryId: missingId,
      correlationId: crypto.randomUUID(),
    });
    expect(result).toEqual({ status: "not_found", deliveryId: missingId });
  });

  it.skipIf(!rabbitAvailable)(
    "asserts durable RabbitMQ topology and confirms publish against live broker",
    async () => {
      const logger = createLogger("worker-int-test");
      const broker = createBrokerClient(RABBIT_URL, logger, {
        prefetch: 0,
        onConnect: async (ch) => {
          await assertDeliveryTopology(ch);
        },
      });

      await broker.connect();

      try {
        const ch = broker.getChannel();
        expect(ch).not.toBeNull();
        if (ch) {
          // Publish a nonexistent deliveryId (worker safely logs warn and acks without mutating real data)
          await expect(
            publishConfirmed(ch, {
              exchange: DELIVERY_EXCHANGE,
              routingKey: DELIVERY_ROUTING_KEY,
              payload: {
                deliveryId: crypto.randomUUID(),
                correlationId: crypto.randomUUID(),
              },
              priority: 4,
              correlationId: crypto.randomUUID(),
            }),
          ).resolves.toBeUndefined();
        }
      } finally {
        await broker.close();
      }
    },
  );
});
