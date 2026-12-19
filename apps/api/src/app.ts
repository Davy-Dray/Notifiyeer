import { checkDatabaseHealth, type PrismaClient, prisma } from "@notifyeer/db";
import type { HealthResponse } from "@notifyeer/shared";
import type { BrokerClient } from "@notifyeer/shared/amqp";
import type { Logger } from "@notifyeer/shared/logger";
import express, { type Request, type Response } from "express";
import swaggerUi from "swagger-ui-express";
import { AuthUseCases } from "./features/auth/application/auth-use-cases.js";
import { BcryptPasswordHasher } from "./features/auth/infrastructure/bcrypt-password-hasher.js";
import { JoseTokenService } from "./features/auth/infrastructure/jose-token-service.js";
import { PrismaAuthUserRepository } from "./features/auth/infrastructure/prisma-auth-user-repository.js";
import { createAuthenticateMiddleware } from "./features/auth/presentation/auth-middleware.js";
import { createAuthRouter } from "./features/auth/presentation/auth-routes.js";
import { DeliveryReadUseCases } from "./features/deliveries/application/delivery-read-use-cases.js";
import { PrismaDeliveryRepository } from "./features/deliveries/infrastructure/prisma-delivery-repository.js";
import { createDeliveriesRouter } from "./features/deliveries/presentation/deliveries-routes.js";
import { SendDirectNotificationUseCase } from "./features/notifications/application/send-direct-notification.js";
import { PrismaNotificationRepository } from "./features/notifications/infrastructure/prisma-notification-repository.js";
import { RabbitMqDeliveryPublisher } from "./features/notifications/infrastructure/rabbitmq-delivery-publisher.js";
import { createNotificationsRouter } from "./features/notifications/presentation/notifications-routes.js";
import { ListUsersUseCase } from "./features/users/application/list-users.js";
import { PrismaUserRepository } from "./features/users/infrastructure/prisma-user-repository.js";
import { createUsersRouter } from "./features/users/presentation/users-routes.js";
import { createOpenApiDocument } from "./openapi.js";
import type { ApiConfig } from "./shared/config.js";
import { correlationIdMiddleware, getCorrelationId } from "./shared/correlation.js";
import { createErrorHandler, NotFoundError } from "./shared/errors.js";

export interface CreateAppDeps {
  broker: BrokerClient;
  logger: Logger;
  config: ApiConfig;
  db?: PrismaClient;
}

export function createApp(deps: CreateAppDeps) {
  const app = express();
  const { broker, logger, config } = deps;
  const db = deps.db ?? prisma;

  app.use(correlationIdMiddleware);
  app.use(express.json());

  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      logger.info(
        {
          correlationId: getCorrelationId(res),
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

  // Feature dependencies
  const passwordHasher = new BcryptPasswordHasher();
  const tokenService = new JoseTokenService(config.jwtSecret, config.jwtExpiresIn);
  const authenticate = createAuthenticateMiddleware(tokenService);

  const authUseCases = new AuthUseCases(
    new PrismaAuthUserRepository(db),
    passwordHasher,
    tokenService,
  );
  const listUsersUseCase = new ListUsersUseCase(new PrismaUserRepository(db));
  const sendDirectUseCase = new SendDirectNotificationUseCase(
    new PrismaNotificationRepository(db),
    new RabbitMqDeliveryPublisher(broker),
  );
  const deliveryReadUseCases = new DeliveryReadUseCases(new PrismaDeliveryRepository(db));

  const v1 = express.Router();
  v1.get("/", (_req: Request, res: Response) => {
    res.json({
      service: "notifyeer-api",
      version: "v1",
      docs: "/docs",
      health: "/health",
    });
  });

  v1.use("/auth", createAuthRouter(authUseCases, authenticate));
  v1.use("/users", createUsersRouter(listUsersUseCase, authenticate));
  v1.use("/notifications", createNotificationsRouter(sendDirectUseCase, authenticate));
  v1.use("/deliveries", createDeliveriesRouter(deliveryReadUseCases, authenticate));

  app.use("/api/v1", v1);

  app.use((_req: Request, _res: Response) => {
    throw new NotFoundError("Route not found");
  });

  app.use(createErrorHandler(logger));

  return app;
}
