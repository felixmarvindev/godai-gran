import { USSD_MENU_VERSION, type UssdSessionState } from "../ussd-session-store.js";
import { truncateUssdPrompt } from "../registration/prompts.js";
import type { UssdCertificateSummary } from "./certificate-ports.js";

/** Must match `@godai/gran` CERTIFICATE_DISCLAIMER (KDPA / GA-051). */
export const USSD_CERTIFICATE_DISCLAIMER =
  "GRAN platform-issued training completion — not a government or HCDA regulatory license.";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function formatCertIssuedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return iso.slice(0, 10);
  }
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Empty My Certificates screen (≤182 chars). */
export function formatCertificateEmptyScreen(): string {
  return truncateUssdPrompt(
    ["No certificate yet.", "Keep learning. Dial *384#.", "0. Menu"].join("\n")
  );
}

/** Issued certificate screen — latest cert + KDPA disclaimer (≤182 chars). */
export function formatCertificateScreen(cert: UssdCertificateSummary): string {
  const shortTitle = cert.courseTitle.replace(/^Commercial\s+/i, "");
  const lines = [
    "GRAN Cert",
    shortTitle,
    `Code: ${cert.certificateCode}`,
    `Issued ${formatCertIssuedDate(cert.issuedAt)}`,
    USSD_CERTIFICATE_DISCLAIMER,
    "0. Menu",
  ];
  return truncateUssdPrompt(lines.join("\n"));
}

export function createCertificateSession(
  userId: string,
  certificates: UssdCertificateSummary[],
  menuContext: UssdSessionState["context"] = {}
): UssdSessionState {
  return {
    flow: "certificates",
    screen: 1,
    menuVersion: USSD_MENU_VERSION,
    userId,
    context: {
      ...menuContext,
      certificateSnapshot: certificates,
    },
    updatedAt: new Date().toISOString(),
  };
}
