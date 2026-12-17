import { checkDatabaseHealth } from "@notifyeer/db";
import type { HealthResponse } from "@notifyeer/shared";
import type { BrokerClient } from "@notifyeer/shared/amqp";
import type { Logger } from "@notifyeer/shared/logger";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import swaggerUi from "swagger-ui-express";
import { createOpenApiDocument } from "./openapi.js";

export function createApp(deps: { broker: BrokerClient; logger: Logger }) {
  const app = express();
  const { broker, logger } = deps;

  app.use(express.json());

  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      logger.info(
        {
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode,
          durationMs: Date.now() - start,
        },
        "HTTP request completed",
      );
    });
    next();
  });

  app.get("/health", async (_req: Request, res: Response) => {
    const postgresOk = await checkDatabaseHealth();
    const rabbitmqOk = broker.isConnected();
    const allHealthy = postgresOk && rabbitmqOk;

    const body: HealthResponse = {
      service: "api",
      status: allHealthy ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      dependencies: {
        postgres: postgresOk ? "ok" : "error",
        rabbitmq: rabbitmqOk ? "ok" : "error",
      },
    };

    res.status(allHealthy ? 200 : 503).json(body);
  });

  const openApiDoc = createOpenApiDocument();
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiDoc));

  const v1 = express.Router();
  v1.get("/", (_req: Request, res: Response) => {
    res.json({
      service: "notifyeer-api",
      version: "v1",
      docs: "/docs",
      health: "/health",
    });
  });

  app.use("/api/v1", v1);

  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      logger.error({ err }, "Unhandled API error");
      res.status(500).json({ error: "Internal server error" });
    },
  );

  return app;
}
