import { describe, expect, it } from "vitest";
import {
  aggregateCertificateVerifyHits,
  resolveCertificateVerifySource,
} from "./certificate-verify-analytics.js";

describe("certificate verify analytics (S9-09)", () => {
  it("resolves source from query or signature presence", () => {
    expect(resolveCertificateVerifySource({ source: "page" })).toBe("page");
    expect(resolveCertificateVerifySource({ hasSignature: true })).toBe("qr");
    expect(resolveCertificateVerifySource({})).toBe("api");
  });

  it("aggregates hits by source, course, cert, and day", () => {
    const analytics = aggregateCertificateVerifyHits(
      [
        {
          createdAt: new Date("2026-07-20T10:00:00.000Z"),
          payloadJson: {
            eventType: "gran.certificate.verified",
            payload: {
              certificateCode: "GRAN-AVO-A",
              courseId: "course-1",
              source: "qr",
              found: true,
            },
          },
        },
        {
          createdAt: new Date("2026-07-20T11:00:00.000Z"),
          payloadJson: {
            eventType: "gran.certificate.verified",
            payload: {
              certificateCode: "GRAN-AVO-A",
              courseId: "course-1",
              source: "page",
              found: true,
            },
          },
        },
        {
          createdAt: new Date("2026-07-21T09:00:00.000Z"),
          payloadJson: {
            eventType: "gran.certificate.verified",
            payload: {
              certificateCode: "UNKNOWN",
              source: "api",
              found: false,
            },
          },
        },
      ],
      { from: null, to: null }
    );

    expect(analytics.totals.all).toBe(3);
    expect(analytics.totals.found).toBe(2);
    expect(analytics.totals.notFound).toBe(1);
    expect(analytics.totals.bySource).toEqual({ api: 1, page: 1, qr: 1 });
    expect(analytics.byCourse[0]).toMatchObject({ courseId: "course-1", count: 2 });
    expect(analytics.byCertificate[0]).toMatchObject({
      certificateCode: "GRAN-AVO-A",
      count: 2,
    });
    expect(analytics.byDay).toHaveLength(2);
  });
});
