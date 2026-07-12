/**
 * Parse SMS_ALLOWLIST env (comma/space separated E.164 or local Kenyan numbers).
 * Normalizes to +254… form for comparison.
 */
export function parseSmsAllowlist(raw: string | undefined): string[] {
  if (!raw?.trim()) return [];
  return raw
    .split(/[,;\s]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map(normalizeAllowlistMsisdn)
    .filter((part, index, all) => all.indexOf(part) === index);
}

/** Loose normalize for allowlist matching (does not throw). */
export function normalizeAllowlistMsisdn(raw: string): string {
  const trimmed = raw.trim().replace(/\s/g, "");
  if (/^\+254[17]\d{8}$/.test(trimmed)) return trimmed;
  if (/^254[17]\d{8}$/.test(trimmed)) return `+${trimmed}`;
  if (/^0[17]\d{8}$/.test(trimmed)) return `+254${trimmed.slice(1)}`;
  return trimmed;
}

export type SmsAllowlistPolicy = {
  nodeEnv: string;
  allowlist: string[];
};

/**
 * Live provider send gate:
 * - development/test: only numbers on SMS_ALLOWLIST (empty list = block all live sends)
 * - production: empty allowlist = allow all; non-empty = allowlist only
 */
export function isSmsRecipientAllowed(msisdn: string, policy: SmsAllowlistPolicy): boolean {
  const normalized = normalizeAllowlistMsisdn(msisdn);
  const { nodeEnv, allowlist } = policy;

  if (nodeEnv === "production") {
    if (allowlist.length === 0) return true;
    return allowlist.includes(normalized);
  }

  // development | test | anything else: require explicit allowlist membership
  return allowlist.includes(normalized);
}
