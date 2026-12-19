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

// Priority mapping for RabbitMQ x-max-priority: 10
export const NOTIFICATION_PRIORITY_WEIGHTS: Record<NotificationPriority, number> = {
  low: 1,
  normal: 4,
  high: 7,
  urgent: 10,
};

// Error envelope contracts
export const ApiErrorCodeSchema = z.enum([
  "BAD_REQUEST",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "VALIDATION_ERROR",
  "SERVICE_UNAVAILABLE",
  "INTERNAL_ERROR",
]);

export const ApiErrorResponseSchema = z.object({
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;

// Auth contracts
export const RegisterRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(8).max(72),
  displayName: z.string().trim().min(1).max(120),
});

export const LoginRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(1),
});

export const AuthResponseSchema = z.object({
  token: z.string(),
  user: UserDtoSchema,
});

export const MeResponseSchema = z.object({
  user: UserDtoSchema,
});

export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;
export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type AuthResponse = z.infer<typeof AuthResponseSchema>;
export type MeResponse = z.infer<typeof MeResponseSchema>;

// Users contracts
export const ListUsersQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const ListUsersResponseSchema = z.object({
  data: z.array(UserDtoSchema),
});

export type ListUsersQuery = z.infer<typeof ListUsersQuerySchema>;
export type ListUsersResponse = z.infer<typeof ListUsersResponseSchema>;

// Direct notification contracts
const MAX_METADATA_BYTES = 16 * 1024;

export const DirectNotificationRequestSchema = z.object({
  recipientUserId: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(10000),
  priority: NotificationPrioritySchema.optional().default("normal"),
  metadata: z
    .record(z.unknown())
    .nullable()
    .optional()
    .refine((value) => {
      if (value == null) return true;
      return new TextEncoder().encode(JSON.stringify(value)).length <= MAX_METADATA_BYTES;
    }, "Metadata must be 16 KB or smaller"),
});

export const DirectNotificationResponseSchema = z.object({
  notification: NotificationDtoSchema,
  deliveries: z.array(DeliveryDtoSchema),
});

export type DirectNotificationRequest = z.infer<typeof DirectNotificationRequestSchema>;
export type DirectNotificationResponse = z.infer<typeof DirectNotificationResponseSchema>;

// Delivery history and detail contracts
export const UuidParamSchema = z.object({
  id: z.string().uuid(),
});

export const ListDeliveriesQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const ListDeliveriesResponseSchema = z.object({
  data: z.array(DeliveryDtoSchema),
  nextCursor: z.string().nullable(),
});

export const NotificationSummaryDtoSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  body: z.string(),
  priority: NotificationPrioritySchema,
  metadata: z.record(z.unknown()).nullable(),
  createdByUserId: z.string().uuid().nullable(),
  createdAt: z.string().datetime(),
});

export const DeliveryDetailDtoSchema = DeliveryDtoSchema.extend({
  notification: NotificationSummaryDtoSchema,
});

export const ListDeliveryAttemptsResponseSchema = z.object({
  data: z.array(DeliveryAttemptDtoSchema),
});

export type UuidParam = z.infer<typeof UuidParamSchema>;
export type ListDeliveriesQuery = z.infer<typeof ListDeliveriesQuerySchema>;
export type ListDeliveriesResponse = z.infer<typeof ListDeliveriesResponseSchema>;
export type NotificationSummaryDto = z.infer<typeof NotificationSummaryDtoSchema>;
export type DeliveryDetailDto = z.infer<typeof DeliveryDetailDtoSchema>;
export type ListDeliveryAttemptsResponse = z.infer<typeof ListDeliveryAttemptsResponseSchema>;

// RabbitMQ dispatch message contract
export const DeliveryDispatchMessageSchema = z.object({
  deliveryId: z.string().uuid(),
  correlationId: z.string().uuid(),
});

export type DeliveryDispatchMessage = z.infer<typeof DeliveryDispatchMessageSchema>;

// Worker environment validation schema
export const WorkerEnvSchema = z.object({
  WORKER_HEALTH_PORT: z.coerce.number().int().min(1).max(65535).default(4001),
  RABBITMQ_URL: z.string().min(1).default("amqp://notifyeer:notifyeer_dev@localhost:5672"),
  SIMULATED_DELIVERY_DELAY_MS: z.coerce.number().int().min(0).max(30000).default(0),
  WORKER_PREFETCH: z.coerce.number().int().min(1).max(100).default(10),
});
