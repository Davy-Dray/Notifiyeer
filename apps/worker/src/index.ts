import http from "node:http";
import { checkDatabaseHealth, prisma } from "@notifyeer/db";
import type { HealthResponse } from "@notifyeer/shared";
import { createBrokerClient } from "@notifyeer/shared/amqp";
import { createLogger } from "@notifyeer/shared/logger";
import { ProcessDeliveryUseCase } from "./features/delivery/application/process-delivery.js";
import { PrismaWorkerDeliveryRepository } from "./features/delivery/infrastructure/prisma-worker-delivery-repository.js";
import { SimulatedChannelAdapter } from "./features/delivery/infrastructure/simulated-channel-adapter.js";
import { startDeliveryConsumer } from "./features/delivery/presentation/delivery-consumer.js";
import { loadWorkerConfig } from "./shared/config.js";

const logger = createLogger("worker");
const config = loadWorkerConfig();

const processDeliveryUseCase = new ProcessDeliveryUseCase(
  new PrismaWorkerDeliveryRepository(prisma),
  new SimulatedChannelAdapter(config.simulatedDeliveryDelayMs),
);

const broker = createBrokerClient(config.rabbitUrl, logger, {
  prefetch: config.prefetch,
  onConnect: async (channel) => {
    await startDeliveryConsumer(channel, processDeliveryUseCase, logger);
  },
});

const healthServer = http.createServer(async (req, res) => {
  if (req.url === "/health" && req.method === "GET") {
    const postgresOk = await checkDatabaseHealth();
    const rabbitmqOk = broker.isConnected();
    const allHealthy = postgresOk && rabbitmqOk;

    const body: HealthResponse = {
      service: "worker",
      status: allHealthy ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      dependencies: {
        postgres: postgresOk ? "ok" : "error",
        rabbitmq: rabbitmqOk ? "ok" : "error",
      },
    };

    res.writeHead(allHealthy ? 200 : 503, {
      "content-type": "application/json",
    });
    res.end(JSON.stringify(body));
    return;
  }

  res.writeHead(404, { "content-type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

async function start() {
  try {
    await broker.connect();
  } catch (err) {
    logger.warn({ err }, "Initial RabbitMQ connection failed; will keep retrying in background");
  }

  healthServer.listen(config.healthPort, "0.0.0.0", () => {
    logger.info({ port: config.healthPort }, "Notifyeer worker health server ready");
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "Shutting down worker");
    healthServer.close();
    await broker.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

void start();
