import { z } from "zod";
import { ValidationError } from "../../../shared/errors.js";

const UTC_MICROSECOND_REGEX = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})\.(\d{6})Z$/;

function isValidUtcMicrosecondTimestamp(value: string): boolean {
  const match = UTC_MICROSECOND_REGEX.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  if (hour > 23 || minute > 59 || second > 59) return false;

  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute &&
    date.getUTCSeconds() === second
  );
}

const DeliveryCursorSchema = z.object({
  createdAtUs: z
    .string()
    .regex(UTC_MICROSECOND_REGEX, "Invalid microsecond timestamp")
    .refine(isValidUtcMicrosecondTimestamp, "Invalid calendar timestamp"),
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
