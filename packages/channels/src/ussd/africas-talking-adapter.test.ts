import { ValidationError } from "@godai/platform-kernel";
import { describe, expect, it } from "vitest";
import {
  AfricasTalkingUssdAdapter,
  parseAfricasTalkingUssdPayload,
} from "./africas-talking-adapter.js";

describe("parseAfricasTalkingUssdPayload", () => {
  it("parses standard AT form fields", () => {
    const payload = parseAfricasTalkingUssdPayload({
      sessionId: "ATUid_123",
      phoneNumber: "+254712345678",
      text: "1*2",
      serviceCode: "*384#",
      networkCode: "63902",
    });

    expect(payload).toEqual({
      sessionId: "ATUid_123",
      phoneNumber: "+254712345678",
      text: "1*2",
      serviceCode: "*384#",
      networkCode: "63902",
    });
  });

  it("accepts URLSearchParams", () => {
    const params = new URLSearchParams({
      sessionId: "sess-1",
      phoneNumber: "254712345678",
      text: "",
      serviceCode: "*384#",
    });

    expect(parseAfricasTalkingUssdPayload(params).sessionId).toBe("sess-1");
  });

  it("defaults text to empty on first dial", () => {
    const payload = parseAfricasTalkingUssdPayload({
      sessionId: "sess-1",
      phoneNumber: "+254712345678",
      serviceCode: "*384#",
    });

    expect(payload.text).toBe("");
  });

  it("throws when required fields are missing", () => {
    expect(() =>
      parseAfricasTalkingUssdPayload({
        phoneNumber: "+254712345678",
        serviceCode: "*384#",
      })
    ).toThrow(ValidationError);
  });
});

describe("AfricasTalkingUssdAdapter", () => {
  const adapter = new AfricasTalkingUssdAdapter();

  it("parseInbound normalizes MSISDN and maps fields", () => {
    const inbound = adapter.parseInbound({
      sessionId: "ATUid_456",
      phoneNumber: "0712345678",
      text: "21",
      serviceCode: "*384#",
    });

    expect(inbound).toEqual({
      sessionId: "ATUid_456",
      msisdn: "+254712345678",
      text: "21",
      serviceCode: "*384#",
    });
  });

  it("formatOutbound returns CON for continue session", () => {
    expect(
      adapter.formatOutbound({
        message: "Welcome to Godai\n1. Register",
        continueSession: true,
      })
    ).toBe("CON Welcome to Godai\n1. Register");
  });

  it("formatOutbound returns END to close session", () => {
    expect(
      adapter.formatOutbound({
        message: "Registration complete. Dial again to enrol.",
        continueSession: false,
      })
    ).toBe("END Registration complete. Dial again to enrol.");
  });

  it("round-trips sample AT simulator payload", () => {
    const inbound = adapter.parseInbound({
      sessionId: "ATUid_sim",
      phoneNumber: "+254711082001",
      text: "1*Jane*12345678",
      serviceCode: "*384#",
      networkCode: "63902",
    });

    const outbound = adapter.formatOutbound({
      message: `Hello ${inbound.msisdn}`,
      continueSession: true,
    });

    expect(inbound.text).toBe("1*Jane*12345678");
    expect(outbound.startsWith("CON ")).toBe(true);
  });
});
