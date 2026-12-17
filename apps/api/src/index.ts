import { prisma } from "@notifyeer/db";
import { createBrokerClient } from "@notifyeer/shared/amqp";
import { createLogger } from "@notifyeer/shared/logger";
import { createApp } from "./app.js";

const logger = createLogger("api");
const port = Number(process.env.API_PORT ?? 4000);
const rabbitUrl =
  process.env.RABBITMQ_URL ?? "amqp://notifyeer:notifyeer_dev@localhost:5672";

const broker = createBrokerClient(rabbitUrl, logger);

async function start() {
  try {
    await broker.connect();
  } catch (err) {
    logger.warn(
      { err },
      "Initial RabbitMQ connection failed; will keep retrying in background",
    );
  }

  const app = createApp({ broker, logger });
  const server = app.listen(port, "0.0.0.0", () => {
    logger.info({ port }, "Notifyeer API listening");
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
