import { describe, expect, it } from "vitest";
import {
  isSmsRecipientAllowed,
  normalizeAllowlistMsisdn,
  parseSmsAllowlist,
} from "./sms-allowlist.js";

describe("parseSmsAllowlist", () => {
  it("parses comma-separated numbers to E.164", () => {
    expect(parseSmsAllowlist("+254712345678, 0712345679")).toEqual([
      "+254712345678",
      "+254712345679",
    ]);
  });

  it("returns empty for blank", () => {
    expect(parseSmsAllowlist("")).toEqual([]);
    expect(parseSmsAllowlist(undefined)).toEqual([]);
  });
});

describe("isSmsRecipientAllowed", () => {
  it("blocks all live sends in development when allowlist empty", () => {
    expect(isSmsRecipientAllowed("+254712345678", { nodeEnv: "development", allowlist: [] })).toBe(
      false
    );
  });

  it("allows listed number in development", () => {
    expect(
      isSmsRecipientAllowed("0712345678", {
        nodeEnv: "development",
        allowlist: ["+254712345678"],
      })
    ).toBe(true);
  });

  it("blocks unlisted number in development", () => {
    expect(
      isSmsRecipientAllowed("+254700000001", {
        nodeEnv: "test",
        allowlist: ["+254712345678"],
      })
    ).toBe(false);
  });

  it("allows any number in production when allowlist empty", () => {
    expect(isSmsRecipientAllowed("+254700000001", { nodeEnv: "production", allowlist: [] })).toBe(
      true
    );
  });

  it("enforces allowlist in production when set", () => {
    expect(
      isSmsRecipientAllowed("+254700000001", {
        nodeEnv: "production",
        allowlist: ["+254712345678"],
      })
    ).toBe(false);
  });
});

describe("normalizeAllowlistMsisdn", () => {
  it("normalizes local format", () => {
    expect(normalizeAllowlistMsisdn("0712345678")).toBe("+254712345678");
  });
});
