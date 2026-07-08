import { ValidationError, normalizeMsisdn } from "@godai/platform-kernel";
import type { UssdAdapter, UssdInbound, UssdOutbound } from "../index.js";

/** Africa's Talking USSD callback form fields (application/x-www-form-urlencoded). */
export interface AfricasTalkingUssdPayload {
  sessionId: string;
  phoneNumber: string;
  text: string;
  serviceCode: string;
  networkCode?: string;
}

const REQUIRED_FIELDS = ["sessionId", "phoneNumber", "serviceCode"] as const;

function readStringField(record: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string") {
      return value;
    }
  }
  return undefined;
}

function asFormRecord(raw: unknown): Record<string, unknown> {
  if (raw instanceof URLSearchParams) {
    return Object.fromEntries(raw.entries());
  }
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  throw new ValidationError("Invalid AT USSD payload: expected form object or URLSearchParams");
}

/** Parse and validate AT USSD webhook body without MSISDN normalization. */
export function parseAfricasTalkingUssdPayload(raw: unknown): AfricasTalkingUssdPayload {
  const record = asFormRecord(raw);

  const sessionId = readStringField(record, "sessionId", "SessionId");
  const phoneNumber = readStringField(record, "phoneNumber", "PhoneNumber");
  const serviceCode = readStringField(record, "serviceCode", "ServiceCode");
  const text = readStringField(record, "text", "Text") ?? "";
  const networkCode = readStringField(record, "networkCode", "NetworkCode");

  const missing = REQUIRED_FIELDS.filter((field) => {
    const value = readStringField(record, field, field.charAt(0).toUpperCase() + field.slice(1));
    return value === undefined || value.trim() === "";
  });

  if (missing.length > 0) {
    throw new ValidationError(`Invalid AT USSD payload: missing ${missing.join(", ")}`);
  }

  return {
    sessionId: sessionId!,
    phoneNumber: phoneNumber!,
    text,
    serviceCode: serviceCode!,
    ...(networkCode !== undefined ? { networkCode } : {}),
  };
}

export class AfricasTalkingUssdAdapter implements UssdAdapter {
  parseInbound(raw: unknown): UssdInbound {
    const payload = parseAfricasTalkingUssdPayload(raw);

    return {
      sessionId: payload.sessionId,
      msisdn: normalizeMsisdn(payload.phoneNumber),
      text: payload.text,
      serviceCode: payload.serviceCode,
    };
  }

  formatOutbound(response: UssdOutbound): string {
    const prefix = response.continueSession ? "CON" : "END";
    return `${prefix} ${response.message}`;
  }
}

export function createAfricasTalkingUssdAdapter(): AfricasTalkingUssdAdapter {
  return new AfricasTalkingUssdAdapter();
}
