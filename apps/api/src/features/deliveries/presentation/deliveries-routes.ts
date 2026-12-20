import { ListDeliveriesQuerySchema, UuidParamSchema } from "@notifyeer/shared";
import express, { type Request, type RequestHandler, type Response } from "express";
import { getAuthUser } from "../../auth/presentation/auth-middleware.js";
import type { DeliveryReadUseCases } from "../application/delivery-read-use-cases.js";

export function createDeliveriesRouter(
  deliveryReadUseCases: DeliveryReadUseCases,
  authenticate: RequestHandler,
): express.Router {
  const router = express.Router();

  router.get("/", authenticate, async (req: Request, res: Response) => {
    const query = ListDeliveriesQuerySchema.parse(req.query);
    const authUser = getAuthUser(res);
    const result = await deliveryReadUseCases.listDeliveries({
      authUser,
      cursor: query.cursor,
      limit: query.limit,
    });
    res.status(200).json(result);
  });

  router.get("/:id", authenticate, async (req: Request, res: Response) => {
    const params = UuidParamSchema.parse(req.params);
    const authUser = getAuthUser(res);
    const result = await deliveryReadUseCases.getDeliveryById({
      authUser,
      deliveryId: params.id,
    });
    res.status(200).json(result);
  });

  router.get("/:id/attempts", authenticate, async (req: Request, res: Response) => {
    const params = UuidParamSchema.parse(req.params);
    const authUser = getAuthUser(res);
    const result = await deliveryReadUseCases.listDeliveryAttempts({
      authUser,
      deliveryId: params.id,
    });
    res.status(200).json(result);
  });

  return router;
}
