import { randomBytes } from "node:crypto";

/** Unique public verification code, e.g. GRAN-AVO-A1B2C3D4 */
export function generateCertificateCode(prefix = "GRAN-AVO"): string {
  const suffix = randomBytes(4).toString("hex").toUpperCase();
  return `${prefix}-${suffix}`;
}
