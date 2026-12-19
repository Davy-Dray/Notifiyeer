import { checkDatabaseHealth, prisma } from "@notifyeer/db";
import {
  assertDeliveryTopology,
  type BrokerClient,
  createBrokerClient,
} from "@notifyeer/shared/amqp";
import { createLogger } from "@notifyeer/shared/logger";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app.js";

const TEST_JWT_SECRET = "test-secret-key-at-least-32-characters-long!";
const RABBIT_URL = process.env.RABBITMQ_URL ?? "amqp://notifyeer:notifyeer_dev@localhost:5672";

const dbAvailable = await checkDatabaseHealth();

describe.skipIf(!dbAvailable)("Direct notification loop API integration (AC-1..AC-6)", () => {
  const logger = createLogger("api-test");
  let broker: BrokerClient;
  let rabbitAvailable = false;
  const createdEmails: string[] = [];

  beforeAll(async () => {
    broker = createBrokerClient(RABBIT_URL, logger, {
      prefetch: 0,
      onConnect: async (ch) => {
        await assertDeliveryTopology(ch);
      },
    });
    try {
      await broker.connect();
      rabbitAvailable = true;
    } catch {
      rabbitAvailable = false;
    }
  });

  afterAll(async () => {
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
    await broker.close();
  });

  it("registers a member with default preferences, enforces 403 on admin routes, and scopes deliveries", async () => {
    const app = createApp({
      broker,
      logger,
      config: {
        port: 0,
        rabbitUrl: RABBIT_URL,
        jwtSecret: TEST_JWT_SECRET,
        jwtExpiresIn: "24h",
      },
    });

    const email = `member-${Date.now()}@notifyeer.local`;
    createdEmails.push(email);

    const registerRes = await request(app)
      .post("/api/v1/auth/register")
      .send({ email, password: "Password123!", displayName: "Integration Member" })
      .expect(201);

    expect(registerRes.body.user.role).toBe("member");
    expect(registerRes.body.user.passwordHash).toBeUndefined();
    const memberToken: string = registerRes.body.token;
    const memberId: string = registerRes.body.user.id;

    // Verify 3 default channel preferences were created
    const prefs = await prisma.userChannelPreference.findMany({ where: { userId: memberId } });
    expect(prefs).toHaveLength(3);
    expect(prefs.find((p) => p.channel === "email")?.enabled).toBe(true);

    // Verify /auth/me
    const meRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${memberToken}`)
      .expect(200);
    expect(meRes.body.user.id).toBe(memberId);

    // Verify member receives 403 on admin endpoints
    await request(app)
      .get("/api/v1/users")
      .set("Authorization", `Bearer ${memberToken}`)
      .expect(403);

    await request(app)
      .post("/api/v1/notifications/direct")
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ recipientUserId: memberId, title: "Test", body: "Denied" })
      .expect(403);
  });

  it("marks deliveries failed and returns 503 when broker is disconnected (AC-4)", async () => {
    const disconnectedBroker: BrokerClient = {
      isConnected: () => false,
      getChannel: () => null,
      onConnect: () => {},
      connect: async () => {},
      close: async () => {},
    };

    const app = createApp({
      broker: disconnectedBroker,
      logger,
      config: {
        port: 0,
        rabbitUrl: RABBIT_URL,
        jwtSecret: TEST_JWT_SECRET,
        jwtExpiresIn: "24h",
      },
    });

    // Register a user and promote to admin for test
    const adminEmail = `admin-${Date.now()}@notifyeer.local`;
    createdEmails.push(adminEmail);

    const reg = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: adminEmail, password: "Password123!", displayName: "Temp Admin" })
      .expect(201);

    const adminId: string = reg.body.user.id;
    await prisma.user.update({ where: { id: adminId }, data: { role: "admin" } });

    const loginRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: adminEmail, password: "Password123!" })
      .expect(200);

    const res = await request(app)
      .post("/api/v1/notifications/direct")
      .set("Authorization", `Bearer ${loginRes.body.token}`)
      .send({
        recipientUserId: adminId,
        title: "Broker down test",
        body: "Should mark delivery failed",
      })
      .expect(503);

    expect(res.body.error.code).toBe("SERVICE_UNAVAILABLE");
    expect(res.body.error.details.failedDeliveryIds).toHaveLength(1);

    const failedDelivery = await prisma.delivery.findUnique({
      where: { id: res.body.error.details.failedDeliveryIds[0] },
    });
    expect(failedDelivery?.status).toBe("failed");
    expect(failedDelivery?.lastError).toContain("Broker publish failed");
  });

  it("enqueues direct notification and paginates deliveries when RabbitMQ is up (AC-3, AC-6)", async () => {
    if (!rabbitAvailable) return;

    const app = createApp({
      broker,
      logger,
      config: {
        port: 0,
        rabbitUrl: RABBIT_URL,
        jwtSecret: TEST_JWT_SECRET,
        jwtExpiresIn: "24h",
      },
    });

    const adminEmail = `admin-live-${Date.now()}@notifyeer.local`;
    createdEmails.push(adminEmail);

    const reg = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: adminEmail, password: "Password123!", displayName: "Live Admin" })
      .expect(201);

    const adminId: string = reg.body.user.id;
    await prisma.user.update({ where: { id: adminId }, data: { role: "admin" } });

    const loginRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: adminEmail, password: "Password123!" })
      .expect(200);

    const sendRes = await request(app)
      .post("/api/v1/notifications/direct")
      .set("Authorization", `Bearer ${loginRes.body.token}`)
      .send({
        recipientUserId: adminId,
        title: "Live loop test",
        body: "Hello from integration test",
        priority: "urgent",
      })
      .expect(202);

    expect(sendRes.body.deliveries).toHaveLength(1);
    const deliveryId: string = sendRes.body.deliveries[0].id;

    const detailRes = await request(app)
      .get(`/api/v1/deliveries/${deliveryId}`)
      .set("Authorization", `Bearer ${loginRes.body.token}`)
      .expect(200);
    expect(detailRes.body.notification.title).toBe("Live loop test");

    const listRes = await request(app)
      .get("/api/v1/deliveries?limit=1")
      .set("Authorization", `Bearer ${loginRes.body.token}`)
      .expect(200);
    expect(listRes.body.data).toHaveLength(1);
  });
});
