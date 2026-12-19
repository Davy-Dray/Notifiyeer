import { WorkerEnvSchema } from "@notifyeer/shared";

export interface WorkerConfig {
  healthPort: number;
  rabbitUrl: string;
  simulatedDeliveryDelayMs: number;
  prefetch: number;
}

export function loadWorkerConfig(env: NodeJS.ProcessEnv = process.env): WorkerConfig {
  const parsed = WorkerEnvSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid worker environment configuration: ${issues}`);
  }

  return {
    healthPort: parsed.data.WORKER_HEALTH_PORT,
    rabbitUrl: parsed.data.RABBITMQ_URL,
    simulatedDeliveryDelayMs: parsed.data.SIMULATED_DELIVERY_DELAY_MS,
    prefetch: parsed.data.WORKER_PREFETCH,
  };
}
