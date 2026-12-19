import { describe, expect, it } from "vitest";
import { ValidationError } from "../../../shared/errors.js";
import { decodeDeliveryCursor, encodeDeliveryCursor } from "./cursor.js";

describe("delivery keyset cursor (AC-6)", () => {
  it("encodes and decodes microsecond precision timestamps losslessly", () => {
    const cursor = {
      createdAtUs: "2026-12-19T19:45:12.123456Z",
      id: "11111111-1111-4111-8111-111111111111",
    };

    const encoded = encodeDeliveryCursor(cursor);
    expect(decodeDeliveryCursor(encoded)).toEqual(cursor);
  });

  it("rejects malformed or millisecond-truncated cursors with ValidationError", () => {
    expect(() => decodeDeliveryCursor("not-valid-base64!")).toThrow(ValidationError);

    const msOnly = Buffer.from(
      JSON.stringify({
        createdAtUs: "2026-12-19T19:45:12.123Z",
        id: "11111111-1111-4111-8111-111111111111",
      }),
      "utf8",
    ).toString("base64url");

    expect(() => decodeDeliveryCursor(msOnly)).toThrow(ValidationError);
  });
});
