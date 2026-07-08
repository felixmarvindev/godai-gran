import { describe, expect, it } from "vitest";
import { normalizeMsisdn } from "./msisdn.js";

describe("normalizeMsisdn", () => {
  it("accepts E.164 format", () => {
    expect(normalizeMsisdn("+254712345678")).toBe("+254712345678");
  });

  it("normalizes local 07 format", () => {
    expect(normalizeMsisdn("0712345678")).toBe("+254712345678");
  });

  it("rejects invalid numbers", () => {
    expect(() => normalizeMsisdn("+254812345678")).toThrow();
  });
});
