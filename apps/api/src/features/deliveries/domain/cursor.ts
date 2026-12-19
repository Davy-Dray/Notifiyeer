import { z } from "zod";
import { ValidationError } from "../../../shared/errors.js";

const DeliveryCursorSchema = z.object({
  createdAtUs: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/, "Invalid microsecond timestamp"),
  id: z.string().uuid(),
});

export type DeliveryCursor = z.infer<typeof DeliveryCursorSchema>;

export function encodeDeliveryCursor(cursor: DeliveryCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

export function decodeDeliveryCursor(raw: string): DeliveryCursor {
  try {
    const decoded = Buffer.from(raw, "base64url").toString("utf8");
    const json: unknown = JSON.parse(decoded);
    const parsed = DeliveryCursorSchema.safeParse(json);
    if (!parsed.success) {
      throw new ValidationError("Invalid pagination cursor");
    }
    return parsed.data;
  } catch (err) {
    if (err instanceof ValidationError) {
      throw err;
    }
    throw new ValidationError("Invalid pagination cursor");
  }
}
