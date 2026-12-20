import {
  extendZodWithOpenApi,
  OpenAPIRegistry,
  OpenApiGeneratorV3,
} from "@asteasolutions/zod-to-openapi";
import {
  ApiErrorResponseSchema,
  AuthResponseSchema,
  DeliveryDetailDtoSchema,
  DirectNotificationRequestSchema,
  DirectNotificationResponseSchema,
  HealthResponseSchema,
  ListDeliveriesQuerySchema,
  ListDeliveriesResponseSchema,
  ListDeliveryAttemptsResponseSchema,
  ListUsersQuerySchema,
  ListUsersResponseSchema,
  LoginRequestSchema,
  MeResponseSchema,
  RegisterRequestSchema,
  UuidParamSchema,
} from "@notifyeer/shared";
import { z } from "zod";

extendZodWithOpenApi(z);

export function createOpenApiDocument() {
  const registry = new OpenAPIRegistry();

  const bearerAuth = registry.registerComponent("securitySchemes", "bearerAuth", {
    type: "http",
    scheme: "bearer",
    bearerFormat: "JWT",
  });

  const errorJson = {
    "application/json": {
      schema: ApiErrorResponseSchema,
    },
  };

  registry.registerPath({
    method: "get",
    path: "/health",
    tags: ["System"],
    summary: "Check API, PostgreSQL, and RabbitMQ readiness",
    responses: {
      200: {
        description: "All dependencies are reachable",
        content: { "application/json": { schema: HealthResponseSchema } },
      },
      503: {
        description: "One or more dependencies are degraded",
        content: { "application/json": { schema: HealthResponseSchema } },
      },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/auth/register",
    tags: ["Auth"],
    summary: "Register a new member account with default channel preferences",
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: RegisterRequestSchema } },
      },
    },
    responses: {
      201: {
        description: "Member account created",
        content: { "application/json": { schema: AuthResponseSchema } },
      },
      400: { description: "Malformed JSON", content: errorJson },
      409: { description: "Email already registered", content: errorJson },
      422: { description: "Validation failed", content: errorJson },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/auth/login",
    tags: ["Auth"],
    summary: "Sign in with email and password",
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: LoginRequestSchema } },
      },
    },
    responses: {
      200: {
        description: "Authenticated",
        content: { "application/json": { schema: AuthResponseSchema } },
      },
      400: { description: "Malformed JSON", content: errorJson },
      401: { description: "Invalid credentials", content: errorJson },
      422: { description: "Validation failed", content: errorJson },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/auth/me",
    tags: ["Auth"],
    summary: "Get the currently authenticated user profile",
    security: [{ [bearerAuth.name]: [] }],
    responses: {
      200: {
        description: "Authenticated user profile",
        content: { "application/json": { schema: MeResponseSchema } },
      },
      401: { description: "Unauthorized", content: errorJson },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/users",
    tags: ["Users"],
    summary: "List users (admin only)",
    security: [{ [bearerAuth.name]: [] }],
    request: {
      query: ListUsersQuerySchema,
    },
    responses: {
      200: {
        description: "Users list sorted by display name and email",
        content: { "application/json": { schema: ListUsersResponseSchema } },
      },
      401: { description: "Unauthorized", content: errorJson },
      403: { description: "Admin role required", content: errorJson },
      422: { description: "Invalid query parameters", content: errorJson },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/notifications/direct",
    tags: ["Notifications"],
    summary: "Send a direct notification to a single user (admin only)",
    security: [{ [bearerAuth.name]: [] }],
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: DirectNotificationRequestSchema } },
      },
    },
    responses: {
      202: {
        description: "Notification created and deliveries enqueued",
        content: { "application/json": { schema: DirectNotificationResponseSchema } },
      },
      400: { description: "Malformed JSON", content: errorJson },
      401: { description: "Unauthorized", content: errorJson },
      403: { description: "Admin role required", content: errorJson },
      404: { description: "Recipient not found", content: errorJson },
      422: { description: "Validation failed", content: errorJson },
      503: { description: "Broker publish failed", content: errorJson },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/deliveries",
    tags: ["Deliveries"],
    summary: "List deliveries with cursor pagination (admin: all, member: own)",
    security: [{ [bearerAuth.name]: [] }],
    request: {
      query: ListDeliveriesQuerySchema,
    },
    responses: {
      200: {
        description: "Cursor paginated deliveries",
        content: { "application/json": { schema: ListDeliveriesResponseSchema } },
      },
      401: { description: "Unauthorized", content: errorJson },
      422: { description: "Invalid cursor or limit", content: errorJson },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/deliveries/{id}",
    tags: ["Deliveries"],
    summary: "Get a single delivery with parent notification summary",
    security: [{ [bearerAuth.name]: [] }],
    request: {
      params: UuidParamSchema,
    },
    responses: {
      200: {
        description: "Delivery detail",
        content: { "application/json": { schema: DeliveryDetailDtoSchema } },
      },
      401: { description: "Unauthorized", content: errorJson },
      403: { description: "Forbidden for another user's delivery", content: errorJson },
      404: { description: "Delivery not found", content: errorJson },
      422: { description: "Invalid delivery ID", content: errorJson },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/deliveries/{id}/attempts",
    tags: ["Deliveries"],
    summary: "List immutable delivery attempts for a delivery",
    security: [{ [bearerAuth.name]: [] }],
    request: {
      params: UuidParamSchema,
    },
    responses: {
      200: {
        description: "Delivery attempts ordered by attempt number",
        content: { "application/json": { schema: ListDeliveryAttemptsResponseSchema } },
      },
      401: { description: "Unauthorized", content: errorJson },
      403: { description: "Forbidden for another user's delivery", content: errorJson },
      404: { description: "Delivery not found", content: errorJson },
      422: { description: "Invalid delivery ID", content: errorJson },
    },
  });

  const generator = new OpenApiGeneratorV3(registry.definitions);

  return generator.generateDocument({
    openapi: "3.0.3",
    info: {
      title: "Notifyeer API",
      version: "0.1.0",
      description: "Learning focused notification system API",
    },
    servers: [{ url: "/" }],
  });
}
