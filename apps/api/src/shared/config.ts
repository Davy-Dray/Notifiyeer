import { z } from "zod";

const ApiEnvSchema = z.object({
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1).optional(),
  RABBITMQ_URL: z.string().min(1).default("amqp://notifyeer:notifyeer_dev@localhost:5672"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+(s|m|h|d)$/, "JWT_EXPIRES_IN must match <number><s|m|h|d>, e.g. 24h")
    .default("24h"),
});

export interface ApiConfig {
  port: number;
  rabbitUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
}

export function loadApiConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const parsed = ApiEnvSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid API environment configuration: ${issues}`);
  }

  return {
    port: parsed.data.API_PORT,
    rabbitUrl: parsed.data.RABBITMQ_URL,
    jwtSecret: parsed.data.JWT_SECRET,
    jwtExpiresIn: parsed.data.JWT_EXPIRES_IN,
  };
}
