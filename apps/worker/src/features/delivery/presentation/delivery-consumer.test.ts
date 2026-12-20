import type { ConfirmChannel, ConsumeMessage } from "@notifyeer/shared/amqp";
import { createLogger } from "@notifyeer/shared/logger";
import { describe, expect, it, vi } from "vitest";
import type { ProcessDeliveryUseCase } from "../application/process-delivery.js";
import { startDeliveryConsumer } from "./delivery-consumer.js";

describe("startDeliveryConsumer channel safety", () => {
  it("catches synchronous channel.ack errors when channel closes mid-processing without unhandled rejection", async () => {
    const handlers: Array<(msg: ConsumeMessage | null) => void> = [];

    const fakeChannel = {
      assertExchange: vi.fn().mockResolvedValue({}),
      assertQueue: vi.fn().mockResolvedValue({}),
      bindQueue: vi.fn().mockResolvedValue({}),
      consume: vi.fn().mockImplementation(async (_queue, handler) => {
        handlers.push(handler);
        return { consumerTag: "tag-1" };
      }),
      ack: vi.fn().mockImplementation(() => {
        throw new Error("Channel closed");
      }),
      nack: vi.fn().mockImplementation(() => {
        throw new Error("Channel closed");
      }),
    } as unknown as ConfirmChannel;

    const useCase = {
      execute: vi.fn().mockResolvedValue({
        status: "sent",
        deliveryId: "11111111-1111-4111-8111-111111111111",
        attemptNumber: 1,
        durationMs: 5,
      }),
    } as unknown as ProcessDeliveryUseCase;

    const logger = createLogger("worker-test");
    const warnSpy = vi.spyOn(logger, "warn");

    await startDeliveryConsumer(fakeChannel, useCase, logger);
    expect(handlers).toHaveLength(1);

    const msg = {
      content: Buffer.from(
        JSON.stringify({
          deliveryId: "11111111-1111-4111-8111-111111111111",
          correlationId: "22222222-2222-4222-8222-222222222222",
        }),
        "utf8",
      ),
    } as ConsumeMessage;

    handlers[0]?.(msg);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(fakeChannel.ack).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalled();
  });
});
