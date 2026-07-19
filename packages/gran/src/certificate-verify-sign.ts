import { createHmac, timingSafeEqual } from "node:crypto";

export const CERT_VERIFY_SIG_VERSION = "v1" as const;

export type CertificateSignPayload = {
  certificateCode: string;
  /** YYYY-MM-DD (UTC date of issue) */
  issuedDate: string;
};

/**
 * Canonical string for HMAC (S9-07 / OQ-23).
 * Stable offline: code + issue calendar date only.
 */
export function canonicalCertificatePayload(payload: CertificateSignPayload): string {
  const code = payload.certificateCode.trim().toUpperCase();
  const issuedDate = payload.issuedDate.trim();
  return `${CERT_VERIFY_SIG_VERSION}|${code}|${issuedDate}`;
}

export function issuedDateFrom(issuedAt: Date): string {
  return issuedAt.toISOString().slice(0, 10);
}

export function signCertificatePayload(payload: CertificateSignPayload, secret: string): string {
  const mac = createHmac("sha256", secret)
    .update(canonicalCertificatePayload(payload), "utf8")
    .digest();
  return base64UrlEncode(mac);
}

export function verifyCertificateSignature(
  payload: CertificateSignPayload,
  signature: string,
  secret: string
): boolean {
  if (!signature || !secret) return false;
  const expected = signCertificatePayload(payload, secret);
  const a = Buffer.from(expected);
  const b = Buffer.from(signature.trim());
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function buildSignedVerifyUrl(input: {
  publicBaseUrl: string;
  certificateCode: string;
  issuedAt: Date;
  secret: string;
}): string {
  const base = input.publicBaseUrl.replace(/\/$/, "");
  const issuedDate = issuedDateFrom(input.issuedAt);
  const code = encodeURIComponent(input.certificateCode.trim());
  const sig = signCertificatePayload(
    { certificateCode: input.certificateCode, issuedDate },
    input.secret
  );
  return `${base}/verify/${code}?issued=${issuedDate}&sig=${sig}`;
}

function base64UrlEncode(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
