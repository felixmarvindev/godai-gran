import { DOMAIN_EVENT_TYPES } from "@godai/platform-kernel";

export type CertificateVerifySource = "api" | "page" | "qr";

export type CertificateVerifyHitPayload = {
  certificateCode: string;
  source: CertificateVerifySource;
  found: boolean;
  certificateId?: string;
  userId?: string;
  courseId?: string;
  signatureValid?: boolean | null;
};

export type CertificateVerifyAnalytics = {
  window: { from: string | null; to: string | null };
  totals: {
    all: number;
    found: number;
    notFound: number;
    bySource: Record<CertificateVerifySource, number>;
  };
  byCourse: Array<{ courseId: string; count: number }>;
  byCertificate: Array<{
    certificateCode: string;
    courseId: string | null;
    count: number;
  }>;
  byDay: Array<{
    day: string;
    count: number;
    bySource: Record<CertificateVerifySource, number>;
  }>;
};

export function resolveCertificateVerifySource(input: {
  source?: string | null;
  hasSignature?: boolean;
}): CertificateVerifySource {
  const explicit = input.source?.trim().toLowerCase();
  if (explicit === "api" || explicit === "page" || explicit === "qr") {
    return explicit;
  }
  if (input.hasSignature) return "qr";
  return "api";
}

export function emptySourceCounts(): Record<CertificateVerifySource, number> {
  return { api: 0, page: 0, qr: 0 };
}

type AuditRow = {
  createdAt: Date;
  payloadJson: unknown;
};

/**
 * Aggregate gran.certificate.verified audit rows for the admin dashboard (S9-09).
 */
export function aggregateCertificateVerifyHits(
  rows: AuditRow[],
  window: { from: Date | null; to: Date | null }
): CertificateVerifyAnalytics {
  const bySource = emptySourceCounts();
  const courseCounts = new Map<string, number>();
  const certCounts = new Map<string, { courseId: string | null; count: number }>();
  const dayCounts = new Map<
    string,
    { count: number; bySource: Record<CertificateVerifySource, number> }
  >();

  let found = 0;
  let notFound = 0;

  for (const row of rows) {
    const payload = extractVerifyPayload(row.payloadJson);
    if (!payload) continue;

    bySource[payload.source] += 1;
    if (payload.found) found += 1;
    else notFound += 1;

    if (payload.courseId) {
      courseCounts.set(payload.courseId, (courseCounts.get(payload.courseId) ?? 0) + 1);
    }

    const certKey = payload.certificateCode;
    const existing = certCounts.get(certKey);
    if (existing) {
      existing.count += 1;
      if (!existing.courseId && payload.courseId) existing.courseId = payload.courseId;
    } else {
      certCounts.set(certKey, {
        courseId: payload.courseId ?? null,
        count: 1,
      });
    }

    const day = row.createdAt.toISOString().slice(0, 10);
    const dayRow = dayCounts.get(day) ?? { count: 0, bySource: emptySourceCounts() };
    dayRow.count += 1;
    dayRow.bySource[payload.source] += 1;
    dayCounts.set(day, dayRow);
  }

  return {
    window: {
      from: window.from?.toISOString() ?? null,
      to: window.to?.toISOString() ?? null,
    },
    totals: {
      all: found + notFound,
      found,
      notFound,
      bySource,
    },
    byCourse: [...courseCounts.entries()]
      .map(([courseId, count]) => ({ courseId, count }))
      .sort((a, b) => b.count - a.count),
    byCertificate: [...certCounts.entries()]
      .map(([certificateCode, v]) => ({
        certificateCode,
        courseId: v.courseId,
        count: v.count,
      }))
      .sort((a, b) => b.count - a.count),
    byDay: [...dayCounts.entries()]
      .map(([day, v]) => ({ day, count: v.count, bySource: v.bySource }))
      .sort((a, b) => a.day.localeCompare(b.day)),
  };
}

export const CERTIFICATE_VERIFIED_ACTION = DOMAIN_EVENT_TYPES.CERTIFICATE_VERIFIED;

function extractVerifyPayload(payloadJson: unknown): CertificateVerifyHitPayload | null {
  if (!payloadJson || typeof payloadJson !== "object") return null;
  const envelope = payloadJson as { payload?: unknown; eventType?: string };
  const raw =
    envelope.payload && typeof envelope.payload === "object"
      ? (envelope.payload as Record<string, unknown>)
      : (payloadJson as Record<string, unknown>);

  const certificateCode = typeof raw.certificateCode === "string" ? raw.certificateCode.trim() : "";
  if (!certificateCode) return null;

  const source = resolveCertificateVerifySource({
    source: typeof raw.source === "string" ? raw.source : null,
  });

  return {
    certificateCode,
    source,
    found: raw.found === true,
    certificateId: typeof raw.certificateId === "string" ? raw.certificateId : undefined,
    userId: typeof raw.userId === "string" ? raw.userId : undefined,
    courseId: typeof raw.courseId === "string" ? raw.courseId : undefined,
    signatureValid:
      raw.signatureValid === true || raw.signatureValid === false || raw.signatureValid === null
        ? (raw.signatureValid as boolean | null)
        : null,
  };
}
