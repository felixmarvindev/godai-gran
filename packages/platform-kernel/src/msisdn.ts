import { ValidationError } from "./errors.js";

const KENYA_MSISDN = /^\+254[17]\d{8}$/;

/** Normalize Kenyan MSISDN to E.164 (+254...) */
export function normalizeMsisdn(raw: string): string {
  const trimmed = raw.trim().replace(/\s/g, "");
  let normalized = trimmed;

  if (/^0[17]\d{8}$/.test(trimmed)) {
    normalized = `+254${trimmed.slice(1)}`;
  } else if (/^254[17]\d{8}$/.test(trimmed)) {
    normalized = `+${trimmed}`;
  }

  if (!KENYA_MSISDN.test(normalized)) {
    throw new ValidationError("Invalid Kenyan MSISDN; expected +2547XXXXXXXX or +2541XXXXXXXX");
  }

  return normalized;
}

export function isValidMsisdn(raw: string): boolean {
  try {
    normalizeMsisdn(raw);
    return true;
  } catch {
    return false;
  }
}
