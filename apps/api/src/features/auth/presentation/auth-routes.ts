import { LoginRequestSchema, RegisterRequestSchema } from "@notifyeer/shared";
import express, { type Request, type RequestHandler, type Response } from "express";
import type { AuthUseCases } from "../application/auth-use-cases.js";
import { getAuthUser } from "./auth-middleware.js";

export function createAuthRouter(
  authUseCases: AuthUseCases,
  authenticate: RequestHandler,
): express.Router {
  const router = express.Router();

  router.post("/register", async (req: Request, res: Response) => {
    const input = RegisterRequestSchema.parse(req.body);
    const result = await authUseCases.register(input);
    res.status(201).json(result);
  });

  router.post("/login", async (req: Request, res: Response) => {
    const input = LoginRequestSchema.parse(req.body);
    const result = await authUseCases.login(input);
    res.status(200).json(result);
  });

  router.get("/me", authenticate, async (_req: Request, res: Response) => {
    const authUser = getAuthUser(res);
    const user = await authUseCases.getMe(authUser.id);
    res.status(200).json({ user });
  });

  return router;
}
