import { describe, expect, it } from "vitest";
import {
  DEFAULT_ENGAGEMENT_RISK_THRESHOLDS,
  computeConfirmationLagDays,
  computeInactiveDays,
  parseEngagementRiskThresholds,
  scoreEngagementRisk,
  type EngagementRiskSignals,
} from "./engagement-risk.js";

const base: EngagementRiskSignals = {
  confirmationLagDays: null,
  quizFailCount: 0,
  hasBlockedWeek: false,
  inactiveDays: 0,
  pauseCount: 0,
  currentlyPaused: false,
};

describe("scoreEngagementRisk rules (S9-02)", () => {
  it("returns low when all signals healthy", () => {
    const result = scoreEngagementRisk(base);
    expect(result.level).toBe("low");
    expect(result.score).toBe(0);
  });

  it("raises medium on confirmation lag ≥3 days", () => {
    const result = scoreEngagementRisk({ ...base, confirmationLagDays: 3 });
    expect(result.factors.some((f) => f.key === "confirmation_lag")).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(2);
    expect(["medium", "high"]).toContain(result.level);
  });

  it("raises on quiz fails and blocked week", () => {
    const fail = scoreEngagementRisk({ ...base, quizFailCount: 1 });
    expect(fail.factors.some((f) => f.key === "quiz_fails")).toBe(true);

    const blocked = scoreEngagementRisk({ ...base, hasBlockedWeek: true, quizFailCount: 2 });
    expect(blocked.score).toBeGreaterThanOrEqual(3);
    expect(["medium", "high"]).toContain(blocked.level);
  });

  it("marks high when inactive ≥14 days (FR-08)", () => {
    const result = scoreEngagementRisk({ ...base, inactiveDays: 14 });
    expect(result.level).toBe("high");
    expect(result.factors.some((f) => f.key === "inactive")).toBe(true);
  });

  it("marks critical inactive ≥21 days", () => {
    const result = scoreEngagementRisk({ ...base, inactiveDays: 21 });
    expect(result.level).toBe("high");
    expect(result.score).toBeGreaterThanOrEqual(5);
  });

  it("scores pause history / currently paused", () => {
    const paused = scoreEngagementRisk({ ...base, currentlyPaused: true });
    expect(paused.factors.some((f) => f.key === "pause_history")).toBe(true);
    expect(paused.score).toBeGreaterThanOrEqual(2);

    const multi = scoreEngagementRisk({ ...base, pauseCount: 2 });
    expect(multi.score).toBeGreaterThanOrEqual(2);
  });
});

describe("signal helpers", () => {
  const now = new Date("2026-07-19T12:00:00.000Z");

  it("computeInactiveDays uses last activity or enrol date", () => {
    expect(computeInactiveDays(new Date("2026-07-12T12:00:00.000Z"), now, now)).toBe(7);
    expect(computeInactiveDays(null, new Date("2026-07-01T12:00:00.000Z"), now)).toBe(18);
  });

  it("computeConfirmationLagDays returns null when confirmed", () => {
    expect(computeConfirmationLagDays(null, now)).toBeNull();
    expect(computeConfirmationLagDays(new Date("2026-07-16T12:00:00.000Z"), now)).toBe(3);
  });
});

describe("parseEngagementRiskThresholds", () => {
  it("allows env overrides", () => {
    const { thresholds, overrides } = parseEngagementRiskThresholds({
      RISK_INACTIVE_HIGH_DAYS: "10",
    });
    expect(thresholds.inactiveHighDays).toBe(10);
    expect(overrides).toContain("RISK_INACTIVE_HIGH_DAYS");
    expect(thresholds.confirmationLagMediumDays).toBe(
      DEFAULT_ENGAGEMENT_RISK_THRESHOLDS.confirmationLagMediumDays
    );
  });
});
