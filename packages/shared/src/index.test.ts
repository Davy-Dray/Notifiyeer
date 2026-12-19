import { describe, expect, it } from "vitest";
import {
  ApiErrorResponseSchema,
  ChannelPreferenceDtoSchema,
  DeliveryAttemptDtoSchema,
  DeliveryAttemptStatusSchema,
  DeliveryDispatchMessageSchema,
  DeliveryDtoSchema,
  DeliveryStatusSchema,
  DependencyStatusSchema,
  DirectNotificationRequestSchema,
  HealthResponseSchema,
  IanaTimezoneSchema,
  ListDeliveriesQuerySchema,
  LoginRequestSchema,
  NOTIFICATION_PRIORITY_WEIGHTS,
  NotificationChannelSchema,
  NotificationDtoSchema,
  NotificationPrioritySchema,
  QuietHoursDtoSchema,
  QuietHoursTimeSchema,
  RegisterRequestSchema,
  SubjectDtoSchema,
  SubjectSlugSchema,
  SubscriptionDtoSchema,
  UserDtoSchema,
  UserRoleSchema,
  WorkerEnvSchema,
} from "./index.js";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";
const VALID_UUID_2 = "22222222-2222-4222-8222-222222222222";
const VALID_ISO = "2026-12-19T08:00:00.000Z";

describe("domain enum schemas (covers: AC-5)", () => {
  it("validates UserRoleSchema values and rejects unknown roles", () => {
    expect(UserRoleSchema.parse("admin")).toBe("admin");
    expect(UserRoleSchema.parse("member")).toBe("member");
    expect(UserRoleSchema.safeParse("superadmin").success).toBe(false);
    expect(UserRoleSchema.safeParse("ADMIN").success).toBe(false);
  });

  it("validates NotificationChannelSchema values and rejects unsupported channels", () => {
    expect(NotificationChannelSchema.parse("email")).toBe("email");
    expect(NotificationChannelSchema.parse("sms")).toBe("sms");
    expect(NotificationChannelSchema.parse("push")).toBe("push");
    expect(NotificationChannelSchema.safeParse("webhook").success).toBe(false);
  });

  it("validates NotificationPrioritySchema values and rejects invalid priorities", () => {
    for (const value of ["low", "normal", "high", "urgent"] as const) {
      expect(NotificationPrioritySchema.parse(value)).toBe(value);
    }
    expect(NotificationPrioritySchema.safeParse("critical").success).toBe(false);
  });

  it("validates DeliveryStatusSchema lifecycle states and rejects invalid statuses", () => {
    for (const value of [
      "queued",
      "held",
      "processing",
      "sent",
      "failed",
      "dead_letter",
    ] as const) {
      expect(DeliveryStatusSchema.parse(value)).toBe(value);
    }
    expect(DeliveryStatusSchema.safeParse("pending").success).toBe(false);
  });

  it("validates DeliveryAttemptStatusSchema values and rejects invalid outcomes", () => {
    expect(DeliveryAttemptStatusSchema.parse("succeeded")).toBe("succeeded");
    expect(DeliveryAttemptStatusSchema.parse("failed")).toBe("failed");
    expect(DeliveryAttemptStatusSchema.safeParse("retrying").success).toBe(false);
  });
});

describe("format validators (covers: AC-5)", () => {
  describe("QuietHoursTimeSchema", () => {
    it("accepts valid 24 hour HH:MM boundary times", () => {
      expect(QuietHoursTimeSchema.parse("00:00")).toBe("00:00");
      expect(QuietHoursTimeSchema.parse("07:00")).toBe("07:00");
      expect(QuietHoursTimeSchema.parse("22:00")).toBe("22:00");
      expect(QuietHoursTimeSchema.parse("23:59")).toBe("23:59");
    });

    it("rejects out of range or malformed times", () => {
      for (const bad of ["24:00", "23:60", "7:00", "22:5", "22:00:00", "", "midnight"]) {
        expect(QuietHoursTimeSchema.safeParse(bad).success).toBe(false);
      }
    });
  });

  describe("IanaTimezoneSchema", () => {
    it("accepts valid IANA timezone identifiers", () => {
      expect(IanaTimezoneSchema.parse("UTC")).toBe("UTC");
      expect(IanaTimezoneSchema.parse("America/New_York")).toBe("America/New_York");
      expect(IanaTimezoneSchema.parse("Europe/Warsaw")).toBe("Europe/Warsaw");
    });

    it("rejects unknown, empty, or overly long timezone strings", () => {
      expect(IanaTimezoneSchema.safeParse("").success).toBe(false);
      expect(IanaTimezoneSchema.safeParse("Not/A_Zone").success).toBe(false);
      expect(IanaTimezoneSchema.safeParse("A".repeat(65)).success).toBe(false);
    });
  });

  describe("SubjectSlugSchema", () => {
    it("accepts lowercase kebab case slugs", () => {
      expect(SubjectSlugSchema.parse("billing-alerts")).toBe("billing-alerts");
      expect(SubjectSlugSchema.parse("a")).toBe("a");
      expect(SubjectSlugSchema.parse("v2-system-updates-2026")).toBe("v2-system-updates-2026");
    });

    it("rejects uppercase, underscores, leading/trailing/double dashes, and oversized slugs", () => {
      const invalidSlugs = [
        "",
        "Billing-Alerts",
        "billing_alerts",
        "-billing",
        "billing-",
        "billing--alerts",
        "a".repeat(101),
      ];
      for (const bad of invalidSlugs) {
        expect(SubjectSlugSchema.safeParse(bad).success).toBe(false);
      }
    });
  });
});

describe("flat entity DTO schemas (covers: AC-5)", () => {
  it("parses UserDtoSchema and strips passwordHash from output", () => {
    expect("passwordHash" in UserDtoSchema.shape).toBe(false);

    const parsed = UserDtoSchema.parse({
      id: VALID_UUID,
      email: "alice@notifyeer.local",
      displayName: "Alice Member",
      role: "member",
      passwordHash: "$2b$10$shouldneverleak",
      createdAt: VALID_ISO,
      updatedAt: VALID_ISO,
    });

    expect(parsed).toEqual({
      id: VALID_UUID,
      email: "alice@notifyeer.local",
      displayName: "Alice Member",
      role: "member",
      createdAt: VALID_ISO,
      updatedAt: VALID_ISO,
    });
    expect("passwordHash" in parsed).toBe(false);
  });

  it("rejects invalid UUID, email, or non ISO timestamps in UserDtoSchema", () => {
    expect(
      UserDtoSchema.safeParse({
        id: "not-a-uuid",
        email: "alice@notifyeer.local",
        displayName: "Alice",
        role: "member",
        createdAt: VALID_ISO,
        updatedAt: VALID_ISO,
      }).success,
    ).toBe(false);

    expect(
      UserDtoSchema.safeParse({
        id: VALID_UUID,
        email: "not-an-email",
        displayName: "Alice",
        role: "member",
        createdAt: VALID_ISO,
        updatedAt: VALID_ISO,
      }).success,
    ).toBe(false);

    expect(
      UserDtoSchema.safeParse({
        id: VALID_UUID,
        email: "alice@notifyeer.local",
        displayName: "Alice",
        role: "member",
        createdAt: "2026-12-19",
        updatedAt: VALID_ISO,
      }).success,
    ).toBe(false);
  });

  it("parses ChannelPreferenceDtoSchema with nullable address and long push tokens", () => {
    const nullAddr = ChannelPreferenceDtoSchema.parse({
      id: VALID_UUID,
      userId: VALID_UUID_2,
      channel: "email",
      enabled: true,
      address: null,
      createdAt: VALID_ISO,
      updatedAt: VALID_ISO,
    });
    expect(nullAddr.address).toBeNull();

    const longToken = "push_".concat("x".repeat(600));
    const pushPref = ChannelPreferenceDtoSchema.parse({
      id: VALID_UUID,
      userId: VALID_UUID_2,
      channel: "push",
      enabled: true,
      address: longToken,
      createdAt: VALID_ISO,
      updatedAt: VALID_ISO,
    });
    expect(pushPref.address).toBe(longToken);
  });

  it("parses QuietHoursDtoSchema and enforces HH:MM and IANA timezone", () => {
    const parsed = QuietHoursDtoSchema.parse({
      id: VALID_UUID,
      userId: VALID_UUID_2,
      enabled: true,
      startTime: "22:00",
      endTime: "07:00",
      timezone: "America/New_York",
      createdAt: VALID_ISO,
      updatedAt: VALID_ISO,
    });
    expect(parsed.timezone).toBe("America/New_York");

    expect(
      QuietHoursDtoSchema.safeParse({
        id: VALID_UUID,
        userId: VALID_UUID_2,
        enabled: true,
        startTime: "25:00",
        endTime: "07:00",
        timezone: "America/New_York",
        createdAt: VALID_ISO,
        updatedAt: VALID_ISO,
      }).success,
    ).toBe(false);
  });

  it("parses SubjectDtoSchema with nullable description and archivedAt", () => {
    const active = SubjectDtoSchema.parse({
      id: VALID_UUID,
      slug: "billing-alerts",
      name: "Billing Alerts",
      description: null,
      archivedAt: null,
      createdAt: VALID_ISO,
      updatedAt: VALID_ISO,
    });
    expect(active.archivedAt).toBeNull();

    const archived = SubjectDtoSchema.parse({
      ...active,
      description: "Billing notices",
      archivedAt: VALID_ISO,
    });
    expect(archived.archivedAt).toBe(VALID_ISO);
  });

  it("parses SubscriptionDtoSchema", () => {
    const parsed = SubscriptionDtoSchema.parse({
      id: VALID_UUID,
      userId: VALID_UUID_2,
      subjectId: VALID_UUID,
      createdAt: VALID_ISO,
    });
    expect(parsed.subjectId).toBe(VALID_UUID);
  });

  it("parses NotificationDtoSchema with nullable subjectId, createdByUserId, and metadata", () => {
    const direct = NotificationDtoSchema.parse({
      id: VALID_UUID,
      subjectId: null,
      createdByUserId: null,
      title: "Direct alert",
      body: "Hello world",
      priority: "urgent",
      metadata: null,
      createdAt: VALID_ISO,
    });
    expect(direct.subjectId).toBeNull();
    expect(direct.metadata).toBeNull();

    const broadcast = NotificationDtoSchema.parse({
      ...direct,
      subjectId: VALID_UUID_2,
      createdByUserId: VALID_UUID,
      metadata: { invoiceId: "inv_123", amountCents: 4200 },
    });
    expect(broadcast.metadata).toEqual({ invoiceId: "inv_123", amountCents: 4200 });
  });

  it("parses DeliveryDtoSchema and rejects invalid attempt counters", () => {
    const valid = {
      id: VALID_UUID,
      notificationId: VALID_UUID_2,
      userId: VALID_UUID,
      channel: "email" as const,
      recipientAddress: "alice@notifyeer.local",
      priority: "high" as const,
      status: "queued" as const,
      attemptCount: 0,
      maxAttempts: 3,
      processingStartedAt: null,
      heldUntil: null,
      nextRetryAt: null,
      sentAt: null,
      deadLetteredAt: null,
      lastError: null,
      createdAt: VALID_ISO,
      updatedAt: VALID_ISO,
    };

    expect(DeliveryDtoSchema.parse(valid).status).toBe("queued");
    expect(DeliveryDtoSchema.safeParse({ ...valid, attemptCount: -1 }).success).toBe(false);
    expect(DeliveryDtoSchema.safeParse({ ...valid, maxAttempts: 0 }).success).toBe(false);
  });

  it("parses DeliveryAttemptDtoSchema and rejects non positive attemptNumber or negative durationMs", () => {
    const valid = {
      id: VALID_UUID,
      deliveryId: VALID_UUID_2,
      attemptNumber: 1,
      channel: "sms" as const,
      status: "failed" as const,
      errorMessage: "Provider timeout",
      providerResponse: { code: 504 },
      durationMs: 120,
      attemptedAt: VALID_ISO,
    };

    expect(DeliveryAttemptDtoSchema.parse(valid).attemptNumber).toBe(1);
    expect(DeliveryAttemptDtoSchema.safeParse({ ...valid, attemptNumber: 0 }).success).toBe(false);
    expect(DeliveryAttemptDtoSchema.safeParse({ ...valid, durationMs: -5 }).success).toBe(false);
  });

  it("parses HealthResponseSchema and DependencyStatusSchema", () => {
    expect(DependencyStatusSchema.parse("ok")).toBe("ok");
    const health = HealthResponseSchema.parse({
      service: "api",
      status: "ok",
      timestamp: VALID_ISO,
      dependencies: { postgres: "ok", rabbitmq: "ok" },
    });
    expect(health.status).toBe("ok");
  });
});

describe("Slice 1 API and worker contracts (covers: AC-1, AC-3, AC-5, AC-6, AC-8)", () => {
  it("normalizes RegisterRequestSchema and LoginRequestSchema emails and enforces password bounds", () => {
    const reg = RegisterRequestSchema.parse({
      email: "  Alice@Notifyeer.Local  ",
      password: "Password123!",
      displayName: "  Alice  ",
    });
    expect(reg.email).toBe("alice@notifyeer.local");
    expect(reg.displayName).toBe("Alice");

    expect(
      RegisterRequestSchema.safeParse({
        email: "alice@notifyeer.local",
        password: "a".repeat(73),
        displayName: "Alice",
      }).success,
    ).toBe(false);

    const login = LoginRequestSchema.parse({
      email: "  ADMIN@NOTIFYEER.LOCAL ",
      password: "x",
    });
    expect(login.email).toBe("admin@notifyeer.local");
  });

  it("validates DirectNotificationRequestSchema defaults, trimming, and 16 KB metadata limit", () => {
    const parsed = DirectNotificationRequestSchema.parse({
      recipientUserId: VALID_UUID,
      title: "  Hello  ",
      body: "  World  ",
    });
    expect(parsed.priority).toBe("normal");
    expect(parsed.title).toBe("Hello");
    expect(parsed.body).toBe("World");

    const oversized = DirectNotificationRequestSchema.safeParse({
      recipientUserId: VALID_UUID,
      title: "Too big",
      body: "Body",
      metadata: { blob: "x".repeat(17000) },
    });
    expect(oversized.success).toBe(false);
  });

  it("validates DeliveryDispatchMessageSchema, priority weights, pagination query, error envelope, and WorkerEnvSchema", () => {
    expect(
      DeliveryDispatchMessageSchema.parse({
        deliveryId: VALID_UUID,
        correlationId: VALID_UUID_2,
      }).deliveryId,
    ).toBe(VALID_UUID);
    expect(NOTIFICATION_PRIORITY_WEIGHTS.urgent).toBe(10);
    expect(NOTIFICATION_PRIORITY_WEIGHTS.low).toBe(1);

    expect(ListDeliveriesQuerySchema.parse({}).limit).toBe(20);
    expect(ListDeliveriesQuerySchema.safeParse({ limit: 101 }).success).toBe(false);

    expect(
      ApiErrorResponseSchema.parse({
        error: { code: "VALIDATION_ERROR", message: "Bad input" },
      }).error.code,
    ).toBe("VALIDATION_ERROR");

    expect(WorkerEnvSchema.parse({}).SIMULATED_DELIVERY_DELAY_MS).toBe(0);
    expect(WorkerEnvSchema.safeParse({ SIMULATED_DELIVERY_DELAY_MS: -1 }).success).toBe(false);
  });
});
