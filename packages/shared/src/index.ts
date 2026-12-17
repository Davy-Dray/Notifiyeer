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
