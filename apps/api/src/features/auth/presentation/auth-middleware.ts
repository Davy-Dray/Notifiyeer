import type { UserRole } from "@notifyeer/shared";
import type { NextFunction, Request, Response } from "express";
import { ForbiddenError, UnauthorizedError } from "../../../shared/errors.js";
import type { AuthUserContext, TokenService } from "../domain/auth-types.js";

export function createAuthenticateMiddleware(tokenService: TokenService) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.header("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      throw new UnauthorizedError("Missing Bearer authentication token");
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      throw new UnauthorizedError("Missing Bearer authentication token");
    }

    const authUser = await tokenService.verify(token);
    res.locals.authUser = authUser;
    next();
  };
}

export function getAuthUser(res: Response): AuthUserContext {
  const authUser = res.locals.authUser as AuthUserContext | undefined;
  if (!authUser) {
    throw new UnauthorizedError("Authentication required");
  }
  return authUser;
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const authUser = getAuthUser(res);
    if (!allowedRoles.includes(authUser.role)) {
      throw new ForbiddenError("You do not have permission to perform this action");
    }
    next();
  };
}
