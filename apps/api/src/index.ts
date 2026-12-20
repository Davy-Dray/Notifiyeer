import { prisma } from "@notifyeer/db";
import { assertDeliveryTopology, createBrokerClient } from "@notifyeer/shared/amqp";
import { createLogger } from "@notifyeer/shared/logger";
import { createApp } from "./app.js";
import { loadApiConfig } from "./shared/config.js";

const logger = createLogger("api");
const config = loadApiConfig();

const broker = createBrokerClient(config.rabbitUrl, logger, {
  prefetch: 0,
  onConnect: async (channel) => {
    await assertDeliveryTopology(channel);
    logger.info("Asserted RabbitMQ delivery topology");
  },
});

async function start() {
  try {
    await broker.connect();
  } catch (err) {
    logger.warn({ err }, "Initial RabbitMQ connection failed; will keep retrying in background");
  }

  const app = createApp({ broker, logger, config });
  const server = app.listen(config.port, "0.0.0.0", () => {
    logger.info({ port: config.port }, "Notifyeer API listening");
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "Shutting down API");
    server.close();
    await broker.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

void start();
