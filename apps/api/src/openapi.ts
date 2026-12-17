import {
  extendZodWithOpenApi,
  OpenAPIRegistry,
  OpenApiGeneratorV3,
} from "@asteasolutions/zod-to-openapi";
import { HealthResponseSchema } from "@notifyeer/shared";
import { z } from "zod";

extendZodWithOpenApi(z);

export function createOpenApiDocument() {
  const registry = new OpenAPIRegistry();

  registry.registerPath({
    method: "get",
    path: "/health",
    summary: "Check API, PostgreSQL, and RabbitMQ readiness",
    responses: {
      200: {
        description: "All dependencies are reachable",
        content: {
          "application/json": {
            schema: HealthResponseSchema,
          },
        },
      },
      503: {
        description: "One or more dependencies are degraded",
        content: {
          "application/json": {
            schema: HealthResponseSchema,
          },
        },
      },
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
