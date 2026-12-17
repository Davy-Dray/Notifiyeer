import amqplib, { type ChannelModel, type ConfirmChannel } from "amqplib";
import type { Logger } from "./logger.js";

export interface BrokerClient {
  isConnected: () => boolean;
  getChannel: () => ConfirmChannel | null;
  connect: () => Promise<void>;
  close: () => Promise<void>;
}

export function createBrokerClient(
  url: string,
  logger: Logger,
  options?: { prefetch?: number; reconnectDelayMs?: number },
): BrokerClient {
  const prefetch = options?.prefetch ?? 10;
  const reconnectDelayMs = options?.reconnectDelayMs ?? 3000;

  let connection: ChannelModel | null = null;
  let channel: ConfirmChannel | null = null;
  let closing = false;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  const scheduleReconnect = () => {
    if (closing || reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      void connect().catch((err) => {
        logger.error({ err }, "RabbitMQ reconnect failed");
      });
    }, reconnectDelayMs);
  };

  const connect = async (): Promise<void> => {
    if (closing) return;
    try {
      const conn = await amqplib.connect(url);
      conn.on("error", (err) => {
        logger.error({ err }, "RabbitMQ connection error");
      });
      conn.on("close", () => {
        logger.warn("RabbitMQ connection closed");
        connection = null;
        channel = null;
        scheduleReconnect();
      });

      const ch = await conn.createConfirmChannel();
      await ch.prefetch(prefetch);
      ch.on("error", (err) => {
        logger.error({ err }, "RabbitMQ channel error");
      });
      ch.on("close", () => {
        logger.warn("RabbitMQ channel closed");
        channel = null;
      });

      connection = conn;
      channel = ch;
      logger.info({ prefetch }, "Connected to RabbitMQ");
    } catch (err) {
      connection = null;
      channel = null;
      scheduleReconnect();
      throw err;
    }
  };

  const close = async (): Promise<void> => {
    closing = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    try {
      await channel?.close();
    } catch {
      // Ignore close errors during shutdown
    }
    try {
      await connection?.close();
    } catch {
      // Ignore close errors during shutdown
    }
    channel = null;
    connection = null;
  };

  return {
    isConnected: () => connection !== null && channel !== null,
    getChannel: () => channel,
    connect,
    close,
  };
}
