import { DirectNotificationRequestSchema } from "@notifyeer/shared";
import express, { type Request, type RequestHandler, type Response } from "express";
import { getCorrelationId } from "../../../shared/correlation.js";
import { getAuthUser, requireRole } from "../../auth/presentation/auth-middleware.js";
import type { SendDirectNotificationUseCase } from "../application/send-direct-notification.js";

export function createNotificationsRouter(
  sendDirectUseCase: SendDirectNotificationUseCase,
  authenticate: RequestHandler,
): express.Router {
  const router = express.Router();

  router.post(
    "/direct",
    authenticate,
    requireRole("admin"),
    async (req: Request, res: Response) => {
      const request = DirectNotificationRequestSchema.parse(req.body);
      const authUser = getAuthUser(res);
      const correlationId = getCorrelationId(res);

      const result = await sendDirectUseCase.execute({
        request,
        createdByUserId: authUser.id,
        correlationId,
      });

      res.status(202).json(result);
    },
  );

  return router;
}
