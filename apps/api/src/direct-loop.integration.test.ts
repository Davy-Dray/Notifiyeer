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
const probeLogger = createLogger("api-test-probe");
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

describe.skipIf(!dbAvailable)("Direct notification loop API integration (AC-1..AC-6)", () => {
  const logger = createLogger("api-test");
  let broker: BrokerClient;
  const createdEmails: string[] = [];

  beforeAll(async () => {
    broker = createBrokerClient(RABBIT_URL, logger, {
      prefetch: 0,
      onConnect: async (ch) => {
        await assertDeliveryTopology(ch);
      },
    });
    if (rabbitAvailable) {
      await broker.connect();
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

  it.skipIf(!rabbitAvailable)(
    "enqueues direct notification, checks attempts, enforces member 403 on other user deliveries, and paginates (AC-2, AC-3, AC-6)",
    async () => {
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
      const otherMemberEmail = `other-member-${Date.now()}@notifyeer.local`;
      createdEmails.push(adminEmail, otherMemberEmail);

      const reg = await request(app)
        .post("/api/v1/auth/register")
        .send({ email: adminEmail, password: "Password123!", displayName: "Live Admin" })
        .expect(201);

      const otherReg = await request(app)
        .post("/api/v1/auth/register")
        .send({ email: otherMemberEmail, password: "Password123!", displayName: "Other Member" })
        .expect(201);

      const adminId: string = reg.body.user.id;
      const otherMemberToken: string = otherReg.body.token;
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

      const attemptsRes = await request(app)
        .get(`/api/v1/deliveries/${deliveryId}/attempts`)
        .set("Authorization", `Bearer ${loginRes.body.token}`)
        .expect(200);
      expect(Array.isArray(attemptsRes.body.data)).toBe(true);

      // Member cannot read another user's delivery or attempts
      await request(app)
        .get(`/api/v1/deliveries/${deliveryId}`)
        .set("Authorization", `Bearer ${otherMemberToken}`)
        .expect(403);
      await request(app)
        .get(`/api/v1/deliveries/${deliveryId}/attempts`)
        .set("Authorization", `Bearer ${otherMemberToken}`)
        .expect(403);

      const listRes = await request(app)
        .get("/api/v1/deliveries?limit=1")
        .set("Authorization", `Bearer ${loginRes.body.token}`)
        .expect(200);
      expect(listRes.body.data).toHaveLength(1);
    },
  );

  it("returns 401 from /auth/me after user is deleted, preserves same-millisecond cursor rows, and enforces canonical error envelopes (AC-1, AC-6, AC-8)", async () => {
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

    // Malformed JSON -> 400 BAD_REQUEST
    const badJson = await request(app)
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send("{not-valid-json")
      .expect(400);
    expect(badJson.body.error.code).toBe("BAD_REQUEST");

    // Validation error -> 422 VALIDATION_ERROR
    const badReg = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "not-an-email", password: "short", displayName: "   " })
      .expect(422);
    expect(badReg.body.error.code).toBe("VALIDATION_ERROR");

    // Register a temporary user and verify same-millisecond cursor pagination
    const email = `cursor-user-${Date.now()}@notifyeer.local`;
    createdEmails.push(email);
    const reg = await request(app)
      .post("/api/v1/auth/register")
      .send({ email, password: "Password123!", displayName: "Cursor User" })
      .expect(201);

    const userId: string = reg.body.user.id;
    const token: string = reg.body.token;

    const notif = await prisma.notification.create({
      data: {
        createdByUserId: userId,
        title: "Microsecond test",
        body: "Two deliveries in the same millisecond",
        priority: "normal",
      },
    });

    // Insert two deliveries 356 microseconds apart within the exact same millisecond
    const newerId = crypto.randomUUID();
    const olderId = crypto.randomUUID();
    await prisma.$executeRaw`
      INSERT INTO deliveries (
        id, notification_id, user_id, channel, recipient_address, priority, status,
        attempt_count, max_attempts, created_at, updated_at
      ) VALUES
      (
        ${newerId}::uuid, ${notif.id}::uuid, ${userId}::uuid, 'email'::notification_channel,
        ${email}, 'normal'::notification_priority, 'sent'::delivery_status,
        1, 3, '2026-12-19T12:00:00.123456Z'::timestamptz, '2026-12-19T12:00:00.123456Z'::timestamptz
      ),
      (
        ${olderId}::uuid, ${notif.id}::uuid, ${userId}::uuid, 'sms'::notification_channel,
        '+15550009999', 'normal'::notification_priority, 'sent'::delivery_status,
        1, 3, '2026-12-19T12:00:00.123100Z'::timestamptz, '2026-12-19T12:00:00.123100Z'::timestamptz
      )
    `;

    const page1 = await request(app)
      .get("/api/v1/deliveries?limit=1")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(page1.body.data).toHaveLength(1);
    expect(page1.body.data[0].id).toBe(newerId);
    expect(page1.body.nextCursor).toBeTruthy();

    const page2 = await request(app)
      .get(`/api/v1/deliveries?limit=1&cursor=${encodeURIComponent(page1.body.nextCursor)}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.data[0].id).toBe(olderId);
    expect(page2.body.nextCursor).toBeNull();

    // Delete user from PostgreSQL and confirm /auth/me returns 401
    await prisma.user.delete({ where: { id: userId } });
    await request(app).get("/api/v1/auth/me").set("Authorization", `Bearer ${token}`).expect(401);
  });
});
