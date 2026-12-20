import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { checkDatabaseHealth, Prisma, PrismaClient, prisma } from "./index.js";

function expectKnownRequestError(error: unknown, expectedCode: string): void {
  expect(error).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    expect(error.code).toBe(expectedCode);
  }
}

describe("@notifyeer/db live PostgreSQL schema and constraints", () => {
  const createdUserIds: string[] = [];
  const createdSubjectIds: string[] = [];
  const createdNotificationIds: string[] = [];

  afterAll(async () => {
    if (createdNotificationIds.length > 0) {
      await prisma.notification.deleteMany({
        where: { id: { in: createdNotificationIds } },
      });
    }
    if (createdSubjectIds.length > 0) {
      await prisma.subject.deleteMany({
        where: { id: { in: createdSubjectIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    await prisma.$disconnect();
  });

  it("exports singleton prisma client, PrismaClient, Prisma namespace, and passes health check (covers: AC-6)", async () => {
    expect(typeof PrismaClient).toBe("function");
    expect(typeof prisma.$queryRaw).toBe("function");
    expect(typeof prisma.user.findMany).toBe("function");
    expect(Prisma.PrismaClientKnownRequestError).toBeDefined();
    await expect(checkDatabaseHealth()).resolves.toBe(true);
  });

  it("has all eight snake_case tables and five PostgreSQL enums applied (covers: AC-1)", async () => {
    const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    `;
    const tableNames = tables.map((row) => row.tablename);

    for (const expected of [
      "users",
      "user_channel_preferences",
      "user_quiet_hours",
      "subjects",
      "subscriptions",
      "notifications",
      "deliveries",
      "delivery_attempts",
    ]) {
      expect(tableNames).toContain(expected);
    }

    const enums = await prisma.$queryRaw<Array<{ typname: string }>>`
      SELECT t.typname
      FROM pg_type t
      JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = 'public' AND t.typtype = 'e'
    `;
    const enumNames = enums.map((row) => row.typname);

    for (const expected of [
      "user_role",
      "notification_channel",
      "notification_priority",
      "delivery_status",
      "delivery_attempt_status",
    ]) {
      expect(enumNames).toContain(expected);
    }
  });

  it("has all required composite indexes for slices 2 through 7 (covers: AC-3)", async () => {
    const indexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname FROM pg_indexes WHERE schemaname = 'public'
    `;
    const indexNames = indexes.map((row) => row.indexname);

    for (const expected of [
      "subscriptions_subject_id_idx",
      "deliveries_status_held_until_idx",
      "deliveries_created_at_idx",
      "deliveries_user_id_created_at_idx",
      "deliveries_status_channel_priority_created_at_idx",
      "delivery_attempts_delivery_id_attempted_at_idx",
    ]) {
      expect(indexNames).toContain(expected);
    }
  });

  it("enforces all seven unique constraints and ON DELETE RESTRICT on notifications.subject_id (covers: AC-2)", async () => {
    const suffix = randomUUID().slice(0, 8);
    const email = `test-constraint-${suffix}@notifyeer.local`;
    const slug = `test-subject-${suffix}`;
    const longPushToken = "push_token_".concat("z".repeat(600));

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: "hashed",
        displayName: "Constraint Test User",
        role: "member",
      },
    });
    createdUserIds.push(user.id);

    // 1. Unique users.email
    await expect(
      prisma.user.create({
        data: {
          email,
          passwordHash: "hashed",
          displayName: "Duplicate Email",
          role: "member",
        },
      }),
    ).rejects.toSatisfy((err: unknown) => {
      expectKnownRequestError(err, "P2002");
      return true;
    });

    const subject = await prisma.subject.create({
      data: {
        slug,
        name: "Constraint Subject",
      },
    });
    createdSubjectIds.push(subject.id);

    // 2. Unique subjects.slug
    await expect(
      prisma.subject.create({
        data: {
          slug,
          name: "Duplicate Slug",
        },
      }),
    ).rejects.toSatisfy((err: unknown) => {
      expectKnownRequestError(err, "P2002");
      return true;
    });

    // 3. Unique user_channel_preferences(user_id, channel) + TEXT address support
    const pref = await prisma.userChannelPreference.create({
      data: {
        userId: user.id,
        channel: "push",
        enabled: true,
        address: longPushToken,
      },
    });
    expect(pref.address).toBe(longPushToken);

    await expect(
      prisma.userChannelPreference.create({
        data: {
          userId: user.id,
          channel: "push",
          enabled: false,
        },
      }),
    ).rejects.toSatisfy((err: unknown) => {
      expectKnownRequestError(err, "P2002");
      return true;
    });

    // 4. Unique user_quiet_hours.user_id
    await prisma.userQuietHours.create({
      data: {
        userId: user.id,
        enabled: true,
        startTime: "22:00",
        endTime: "07:00",
        timezone: "UTC",
      },
    });

    await expect(
      prisma.userQuietHours.create({
        data: {
          userId: user.id,
          enabled: false,
          startTime: "21:00",
          endTime: "06:00",
          timezone: "UTC",
        },
      }),
    ).rejects.toSatisfy((err: unknown) => {
      expectKnownRequestError(err, "P2002");
      return true;
    });

    // 5. Unique subscriptions(user_id, subject_id)
    await prisma.subscription.create({
      data: {
        userId: user.id,
        subjectId: subject.id,
      },
    });

    await expect(
      prisma.subscription.create({
        data: {
          userId: user.id,
          subjectId: subject.id,
        },
      }),
    ).rejects.toSatisfy((err: unknown) => {
      expectKnownRequestError(err, "P2002");
      return true;
    });

    // 6. Unique deliveries(notification_id, user_id, channel) + TEXT recipient_address
    const notification = await prisma.notification.create({
      data: {
        subjectId: subject.id,
        createdByUserId: user.id,
        title: "Constraint test notification",
        body: "Body",
        priority: "normal",
      },
    });
    createdNotificationIds.push(notification.id);

    const delivery = await prisma.delivery.create({
      data: {
        notificationId: notification.id,
        userId: user.id,
        channel: "push",
        recipientAddress: longPushToken,
        priority: "normal",
      },
    });
    expect(delivery.recipientAddress).toBe(longPushToken);

    await expect(
      prisma.delivery.create({
        data: {
          notificationId: notification.id,
          userId: user.id,
          channel: "push",
          recipientAddress: longPushToken,
          priority: "normal",
        },
      }),
    ).rejects.toSatisfy((err: unknown) => {
      expectKnownRequestError(err, "P2002");
      return true;
    });

    // 7. Unique delivery_attempts(delivery_id, attempt_number)
    await prisma.deliveryAttempt.create({
      data: {
        deliveryId: delivery.id,
        attemptNumber: 1,
        channel: "push",
        status: "failed",
        errorMessage: "Simulated timeout",
      },
    });

    await expect(
      prisma.deliveryAttempt.create({
        data: {
          deliveryId: delivery.id,
          attemptNumber: 1,
          channel: "push",
          status: "succeeded",
        },
      }),
    ).rejects.toSatisfy((err: unknown) => {
      expectKnownRequestError(err, "P2002");
      return true;
    });

    // 8. ON DELETE RESTRICT on notifications.subject_id
    await expect(
      prisma.subject.delete({
        where: { id: subject.id },
      }),
    ).rejects.toSatisfy((err: unknown) => {
      expectKnownRequestError(err, "P2003");
      return true;
    });
  });
});
