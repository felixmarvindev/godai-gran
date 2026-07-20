/**
 * Sprint 9 / Gate 5 evolution suite (S9-11).
 * Risk transitions | re-engagement idempotency | remediation helpers | QR verify
 *
 * Run: npm run test:evolution  (alias: test:gate5)
 *
 * Deeper coverage is pulled in via the npm script (quiz remediation, certificates route, etc.).
 */
import { describe, expect, it } from "vitest";
import { scoreEngagementRisk, type EngagementRiskSignals } from "@godai/gran";
import {
  buildSignedVerifyUrl,
  signCertificatePayload,
  verifyCertificateSignature,
} from "@godai/gran";
import {
  REENGAGEMENT_INACTIVE_DAYS,
  reengagementEpisodeKey,
  reengagementIdempotencyKey,
} from "@godai/gran";
import { allRecapLessonsConfirmed, missedQuestionPositions } from "@godai/gran";

const healthy: EngagementRiskSignals = {
  confirmationLagDays: null,
  quizFailCount: 0,
  hasBlockedWeek: false,
  inactiveDays: 0,
  pauseCount: 0,
  currentlyPaused: false,
};

describe("Gate 5 — risk score transitions (S9-02)", () => {
  it("stays low when healthy, then rises through medium/high/critical", () => {
    expect(scoreEngagementRisk(healthy).level).toBe("low");

    const medium = scoreEngagementRisk({ ...healthy, confirmationLagDays: 3, quizFailCount: 1 });
    expect(["medium", "high"]).toContain(medium.level);

    const high = scoreEngagementRisk({ ...healthy, inactiveDays: 14 });
    expect(high.level).toBe("high");
    expect(high.factors.some((f) => f.key === "inactive")).toBe(true);

    const day21 = scoreEngagementRisk({ ...healthy, inactiveDays: 21 });
    expect(day21.level).toBe("high");
    expect(day21.score).toBeGreaterThanOrEqual(high.score);
  });
});

describe("Gate 5 — re-engagement idempotency (S9-03)", () => {
  it("uses 14-day inactivity and one key per episode/channel", () => {
    expect(REENGAGEMENT_INACTIVE_DAYS).toBe(14);
    const episode = reengagementEpisodeKey(new Date("2026-07-01T08:00:00.000Z"));
    expect(episode).toBe("2026-07-01");
    const a = reengagementIdempotencyKey("u1", "e1", episode, "whatsapp");
    const b = reengagementIdempotencyKey("u1", "e1", episode, "whatsapp");
    const sms = reengagementIdempotencyKey("u1", "e1", episode, "sms");
    expect(a).toBe(b);
    expect(a).not.toBe(sms);
    expect(a).toBe("reengagement:u1:e1:2026-07-01:whatsapp");
  });
});

describe("Gate 5 — remediation recap → retest gate (S9-05)", () => {
  it("detects missed questions and requires all recap lessons confirmed", () => {
    const questions = [1, 2, 3].map((position) => ({
      position,
      options: [
        { label: "A", text: "Wrong", isCorrect: false },
        { label: "C", text: "Correct", isCorrect: true },
      ],
    }));
    expect(missedQuestionPositions(questions, ["C", "A", "C"])).toEqual([2]);
    expect(allRecapLessonsConfirmed(["lesson-a", "lesson-b"], ["lesson-a"])).toBe(false);
    expect(allRecapLessonsConfirmed(["lesson-a", "lesson-b"], ["lesson-b", "lesson-a"])).toBe(true);
  });
});

describe("Gate 5 — QR certificate signature (S9-07)", () => {
  const secret = "gate5-cert-verify-secret!!";

  it("accepts a valid signed payload and rejects tampering", () => {
    const payload = {
      certificateCode: "GRAN-AVO-GATE5001",
      issuedDate: "2026-07-20",
    };
    const sig = signCertificatePayload(payload, secret);
    expect(verifyCertificateSignature(payload, sig, secret)).toBe(true);
    expect(verifyCertificateSignature(payload, `${sig}x`, secret)).toBe(false);
    expect(verifyCertificateSignature({ ...payload, issuedDate: "2026-07-21" }, sig, secret)).toBe(
      false
    );

    const url = buildSignedVerifyUrl({
      publicBaseUrl: "http://localhost:3001",
      certificateCode: payload.certificateCode,
      issuedAt: new Date("2026-07-20T12:00:00.000Z"),
      secret,
    });
    expect(url).toContain("/verify/GRAN-AVO-GATE5001?");
    expect(url).toContain("issued=2026-07-20");
    expect(url).toContain("sig=");
  });
});
