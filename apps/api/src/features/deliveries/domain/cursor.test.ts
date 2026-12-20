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

  it("rejects impossible calendar dates and accepts valid leap day timestamps", () => {
    const impossibleDates = [
      "2026-99-99T99:99:99.000000Z",
      "2026-02-31T00:00:00.000000Z",
      "2025-02-29T12:00:00.000000Z",
      "2026-04-31T12:00:00.000000Z",
      "2026-12-19T24:00:00.000000Z",
    ];

    for (const createdAtUs of impossibleDates) {
      const encoded = Buffer.from(
        JSON.stringify({
          createdAtUs,
          id: "11111111-1111-4111-8111-111111111111",
        }),
        "utf8",
      ).toString("base64url");

      expect(() => decodeDeliveryCursor(encoded)).toThrow(ValidationError);
    }

    const leapDay = {
      createdAtUs: "2024-02-29T23:59:59.999999Z",
      id: "11111111-1111-4111-8111-111111111111",
    };
    expect(decodeDeliveryCursor(encodeDeliveryCursor(leapDay))).toEqual(leapDay);
  });
});
