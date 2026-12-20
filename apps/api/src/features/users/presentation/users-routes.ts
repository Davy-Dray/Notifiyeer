import { ListUsersQuerySchema } from "@notifyeer/shared";
import express, { type Request, type RequestHandler, type Response } from "express";
import { requireRole } from "../../auth/presentation/auth-middleware.js";
import type { ListUsersUseCase } from "../application/list-users.js";

export function createUsersRouter(
  listUsersUseCase: ListUsersUseCase,
  authenticate: RequestHandler,
): express.Router {
  const router = express.Router();

  router.get("/", authenticate, requireRole("admin"), async (req: Request, res: Response) => {
    const query = ListUsersQuerySchema.parse(req.query);
    const result = await listUsersUseCase.execute(query.limit);
    res.status(200).json(result);
  });

  return router;
}
