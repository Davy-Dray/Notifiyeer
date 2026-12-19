import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

const UuidSchema = z.string().uuid();

export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const headerValue = req.header("x-request-id");
  const parsed = UuidSchema.safeParse(headerValue);
  const correlationId = parsed.success ? parsed.data : crypto.randomUUID();

  res.locals.correlationId = correlationId;
  res.setHeader("x-request-id", correlationId);
  next();
}

export function getCorrelationId(res: Response): string {
  return typeof res.locals.correlationId === "string"
    ? res.locals.correlationId
    : crypto.randomUUID();
}
