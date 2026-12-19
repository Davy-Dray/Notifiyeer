import amqplib, {
  type ChannelModel,
  type ConfirmChannel,
  type ConsumeMessage,
  type Message,
} from "amqplib";
import type { Logger } from "./logger.js";

export type { ConfirmChannel, ConsumeMessage };

export const DELIVERY_EXCHANGE = "notifyeer.direct";
export const DELIVERY_QUEUE = "notifyeer.deliveries";
export const DELIVERY_ROUTING_KEY = "deliveries.dispatch";
export const DELIVERY_MAX_PRIORITY = 10;

export type BrokerConnectHandler = (channel: ConfirmChannel) => Promise<void> | void;

export interface BrokerClient {
  isConnected: () => boolean;
  getChannel: () => ConfirmChannel | null;
  onConnect: (handler: BrokerConnectHandler) => void;
  connect: () => Promise<void>;
  close: () => Promise<void>;
}

export interface PublishConfirmedParams {
  exchange: string;
  routingKey: string;
  payload: unknown;
  priority?: number;
  correlationId?: string;
}

export async function assertDeliveryTopology(channel: ConfirmChannel): Promise<void> {
  await channel.assertExchange(DELIVERY_EXCHANGE, "direct", { durable: true });
  await channel.assertQueue(DELIVERY_QUEUE, {
    durable: true,
    arguments: { "x-max-priority": DELIVERY_MAX_PRIORITY },
  });
  await channel.bindQueue(DELIVERY_QUEUE, DELIVERY_EXCHANGE, DELIVERY_ROUTING_KEY);
}

export function publishConfirmed(
  channel: ConfirmChannel,
  params: PublishConfirmedParams,
): Promise<void> {
  const buffer = Buffer.from(JSON.stringify(params.payload), "utf8");
  const messageId = params.correlationId ?? crypto.randomUUID();

  return new Promise<void>((resolve, reject) => {
    let settled = false;
    let returnedError: Error | null = null;

    const cleanup = () => {
      channel.off("return", onReturn);
      channel.off("error", onError);
      channel.off("close", onClose);
    };

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const succeed = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const onReturn = (msg: Message) => {
      if (msg.properties.messageId === messageId) {
        returnedError = new Error(
          `Message unroutable on exchange ${msg.fields.exchange} with key ${msg.fields.routingKey}`,
        );
      }
    };

    const onError = (err: unknown) => {
      fail(err instanceof Error ? err : new Error(String(err)));
    };

    const onClose = () => {
      fail(new Error("RabbitMQ channel closed before publisher confirmation"));
    };

    channel.on("return", onReturn);
    channel.on("error", onError);
    channel.on("close", onClose);

    try {
      channel.publish(
        params.exchange,
        params.routingKey,
        buffer,
        {
          persistent: true,
          mandatory: true,
          contentType: "application/json",
          priority: params.priority,
          correlationId: params.correlationId,
          messageId,
        },
        (err) => {
          if (err) {
            fail(err instanceof Error ? err : new Error(String(err)));
            return;
          }
          if (returnedError) {
            fail(returnedError);
            return;
          }
          succeed();
        },
      );
    } catch (err) {
      fail(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

export function createBrokerClient(
  url: string,
  logger: Logger,
  options?: {
    prefetch?: number;
    reconnectDelayMs?: number;
    onConnect?: BrokerConnectHandler;
  },
): BrokerClient {
  const prefetch = options?.prefetch ?? 10;
  const reconnectDelayMs = options?.reconnectDelayMs ?? 3000;
  const connectHandlers: BrokerConnectHandler[] = [];

  if (options?.onConnect) {
    connectHandlers.push(options.onConnect);
  }

  let connection: ChannelModel | null = null;
  let channel: ConfirmChannel | null = null;
  let closing = false;
  let connecting = false;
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

  const resetAndReconnect = async (staleConn: ChannelModel | null) => {
    connection = null;
    channel = null;
    if (staleConn) {
      try {
        await staleConn.close();
      } catch {
        // Ignore close errors during recovery
      }
    }
    scheduleReconnect();
  };

  const connect = async (): Promise<void> => {
    if (closing || connecting) return;
    connecting = true;
    let conn: ChannelModel | null = null;
    try {
      conn = await amqplib.connect(url);
      const activeConn = conn;

      activeConn.on("error", (err) => {
        logger.error({ err }, "RabbitMQ connection error");
      });
      activeConn.on("close", () => {
        logger.warn("RabbitMQ connection closed");
        if (connection === activeConn) {
          connection = null;
          channel = null;
          scheduleReconnect();
        }
      });

      const ch = await activeConn.createConfirmChannel();
      if (prefetch > 0) {
        await ch.prefetch(prefetch);
      }

      ch.on("error", (err) => {
        logger.error({ err }, "RabbitMQ channel error");
      });
      ch.on("close", () => {
        logger.warn("RabbitMQ channel closed");
        if (channel === ch) {
          void resetAndReconnect(activeConn);
        }
      });

      for (const handler of connectHandlers) {
        await handler(ch);
      }

      connection = activeConn;
      channel = ch;
      logger.info({ prefetch }, "Connected to RabbitMQ");
    } catch (err) {
      connection = null;
      channel = null;
      if (conn) {
        try {
          await conn.close();
        } catch {
          // Ignore close errors after failed setup
        }
      }
      scheduleReconnect();
      throw err;
    } finally {
      connecting = false;
    }
  };

  const close = async (): Promise<void> => {
    closing = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    const ch = channel;
    const conn = connection;
    channel = null;
    connection = null;
    try {
      await ch?.close();
    } catch {
      // Ignore close errors during shutdown
    }
    try {
      await conn?.close();
    } catch {
      // Ignore close errors during shutdown
    }
  };

  return {
    isConnected: () => connection !== null && channel !== null,
    getChannel: () => channel,
    onConnect: (handler: BrokerConnectHandler) => {
      connectHandlers.push(handler);
    },
    connect,
    close,
  };
}
