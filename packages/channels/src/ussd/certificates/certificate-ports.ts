/** Port for USSD My Certificates (S6-08). Implemented in apps/api. */

export type UssdCertificateSummary = {
  courseTitle: string;
  certificateCode: string;
  /** ISO-8601 issued timestamp */
  issuedAt: string;
};

export type UssdCertificateLookup =
  { status: "issued"; certificates: UssdCertificateSummary[] } | { status: "none" };

export interface UssdCertificatePort {
  listCertificates(userId: string): Promise<UssdCertificateLookup>;
}
