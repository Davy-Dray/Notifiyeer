import { z } from "zod";

export const DependencyStatusSchema = z.enum(["ok", "error"]);

export const HealthResponseSchema = z.object({
  service: z.string(),
  status: z.enum(["ok", "degraded"]),
  timestamp: z.string().datetime(),
  dependencies: z.object({
    postgres: DependencyStatusSchema,
    rabbitmq: DependencyStatusSchema,
  }),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type DependencyStatus = z.infer<typeof DependencyStatusSchema>;

// Domain enums
export const UserRoleSchema = z.enum(["admin", "member"]);
export const NotificationChannelSchema = z.enum(["email", "sms", "push"]);
export const NotificationPrioritySchema = z.enum(["low", "normal", "high", "urgent"]);
export const DeliveryStatusSchema = z.enum([
  "queued",
  "held",
  "processing",
  "sent",
  "failed",
  "dead_letter",
]);
export const DeliveryAttemptStatusSchema = z.enum(["succeeded", "failed"]);

export type UserRole = z.infer<typeof UserRoleSchema>;
export type NotificationChannel = z.infer<typeof NotificationChannelSchema>;
export type NotificationPriority = z.infer<typeof NotificationPrioritySchema>;
export type DeliveryStatus = z.infer<typeof DeliveryStatusSchema>;
export type DeliveryAttemptStatus = z.infer<typeof DeliveryAttemptStatusSchema>;

// Format validators
export const QuietHoursTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Must be 24-hour HH:MM format");

export const IanaTimezoneSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, "Invalid IANA timezone");

export const SubjectSlugSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be lowercase alphanumeric kebab-case");

// Flat entity DTO schemas (browser-safe, ISO 8601 timestamps, no passwordHash)
export const UserDtoSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  displayName: z.string(),
  role: UserRoleSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const ChannelPreferenceDtoSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  channel: NotificationChannelSchema,
  enabled: z.boolean(),
  address: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const QuietHoursDtoSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  enabled: z.boolean(),
  startTime: QuietHoursTimeSchema,
  endTime: QuietHoursTimeSchema,
  timezone: IanaTimezoneSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const SubjectDtoSchema = z.object({
  id: z.string().uuid(),
  slug: SubjectSlugSchema,
  name: z.string(),
  description: z.string().nullable(),
  archivedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const SubscriptionDtoSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  subjectId: z.string().uuid(),
  createdAt: z.string().datetime(),
});

export const NotificationDtoSchema = z.object({
  id: z.string().uuid(),
  subjectId: z.string().uuid().nullable(),
  createdByUserId: z.string().uuid().nullable(),
  title: z.string(),
  body: z.string(),
  priority: NotificationPrioritySchema,
  metadata: z.record(z.unknown()).nullable(),
  createdAt: z.string().datetime(),
});

export const DeliveryDtoSchema = z.object({
  id: z.string().uuid(),
  notificationId: z.string().uuid(),
  userId: z.string().uuid(),
  channel: NotificationChannelSchema,
  recipientAddress: z.string(),
  priority: NotificationPrioritySchema,
  status: DeliveryStatusSchema,
  attemptCount: z.number().int().nonnegative(),
  maxAttempts: z.number().int().positive(),
  processingStartedAt: z.string().datetime().nullable(),
  heldUntil: z.string().datetime().nullable(),
  nextRetryAt: z.string().datetime().nullable(),
  sentAt: z.string().datetime().nullable(),
  deadLetteredAt: z.string().datetime().nullable(),
  lastError: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const DeliveryAttemptDtoSchema = z.object({
  id: z.string().uuid(),
  deliveryId: z.string().uuid(),
  attemptNumber: z.number().int().positive(),
  channel: NotificationChannelSchema,
  status: DeliveryAttemptStatusSchema,
  errorMessage: z.string().nullable(),
  providerResponse: z.record(z.unknown()).nullable(),
  durationMs: z.number().int().nonnegative().nullable(),
  attemptedAt: z.string().datetime(),
});

export type UserDto = z.infer<typeof UserDtoSchema>;
export type ChannelPreferenceDto = z.infer<typeof ChannelPreferenceDtoSchema>;
export type QuietHoursDto = z.infer<typeof QuietHoursDtoSchema>;
export type SubjectDto = z.infer<typeof SubjectDtoSchema>;
export type SubscriptionDto = z.infer<typeof SubscriptionDtoSchema>;
export type NotificationDto = z.infer<typeof NotificationDtoSchema>;
export type DeliveryDto = z.infer<typeof DeliveryDtoSchema>;
export type DeliveryAttemptDto = z.infer<typeof DeliveryAttemptDtoSchema>;
