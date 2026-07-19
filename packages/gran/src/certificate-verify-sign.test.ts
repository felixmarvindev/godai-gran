import { describe, expect, it } from "vitest";
import {
  buildSignedVerifyUrl,
  canonicalCertificatePayload,
  issuedDateFrom,
  signCertificatePayload,
  verifyCertificateSignature,
} from "./certificate-verify-sign.js";

describe("certificate verify HMAC (S9-07)", () => {
  const secret = "test-cert-verify-secret-32chars!!";

  it("signs and verifies stably", () => {
    const payload = {
      certificateCode: "GRAN-AVO-ABCD1234",
      issuedDate: "2026-07-20",
    };
    expect(canonicalCertificatePayload(payload)).toBe("v1|GRAN-AVO-ABCD1234|2026-07-20");
    const sig = signCertificatePayload(payload, secret);
    expect(sig.length).toBeGreaterThan(20);
    expect(verifyCertificateSignature(payload, sig, secret)).toBe(true);
    expect(verifyCertificateSignature(payload, sig + "x", secret)).toBe(false);
    expect(verifyCertificateSignature({ ...payload, issuedDate: "2026-07-21" }, sig, secret)).toBe(
      false
    );
  });

  it("builds signed verify URL", () => {
    const issuedAt = new Date("2026-07-20T15:30:00.000Z");
    expect(issuedDateFrom(issuedAt)).toBe("2026-07-20");
    const url = buildSignedVerifyUrl({
      publicBaseUrl: "https://admin.example.com/",
      certificateCode: "GRAN-AVO-ABCD1234",
      issuedAt,
      secret,
    });
    expect(url).toMatch(
      /^https:\/\/admin\.example\.com\/verify\/GRAN-AVO-ABCD1234\?issued=2026-07-20&sig=/
    );
  });
});
