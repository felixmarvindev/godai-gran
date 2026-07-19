/**
 * Rules-based engagement risk scoring (S9-02 / FR-08).
 * Thresholds align with pilot-runbook Day 3 / 14 / 21 and LESSON_REMINDER_DAYS=3.
 */

export type EngagementRiskLevel = "low" | "medium" | "high";

export type EngagementRiskThresholds = {
  /** Unconfirmed delivery lag (days) → medium contribution */
  confirmationLagMediumDays: number;
  /** Unconfirmed delivery lag (days) → high contribution */
  confirmationLagHighDays: number;
  /** Days since last activity → medium */
  inactiveMediumDays: number;
  /** Days since last activity → high (FR-08 re-engagement window) */
  inactiveHighDays: number;
  /** Days since last activity → critical high (Day-21 SOP) */
  inactiveCriticalDays: number;
  /** Failed quiz attempts before elevated risk */
  quizFailMediumCount: number;
  /** Failed quiz attempts (or blocked week) → high */
  quizFailHighCount: number;
  /** Pause events in lookback → medium */
  pauseMediumCount: number;
  /** Numeric score cutoffs (inclusive) for level */
  scoreMediumMin: number;
  scoreHighMin: number;
};

/** Documented defaults — override via env / config object. */
export const DEFAULT_ENGAGEMENT_RISK_THRESHOLDS: EngagementRiskThresholds = {
  confirmationLagMediumDays: 3,
  confirmationLagHighDays: 7,
  inactiveMediumDays: 7,
  inactiveHighDays: 14,
  inactiveCriticalDays: 21,
  quizFailMediumCount: 1,
  quizFailHighCount: 2,
  pauseMediumCount: 1,
  scoreMediumMin: 2,
  scoreHighMin: 6,
};

export type EngagementRiskSignals = {
  /** Days since oldest unconfirmed delivery (null if none) */
  confirmationLagDays: number | null;
  /** Count of failed quiz attempts (all weeks) */
  quizFailCount: number;
  /** True if any week is blocked (≥2 fails, never passed) */
  hasBlockedWeek: boolean;
  /** Days since last learner activity (null = never active beyond enrol) */
  inactiveDays: number | null;
  /** Pause events observed (audit) + 1 if currently paused */
  pauseCount: number;
  currentlyPaused: boolean;
};

export type EngagementRiskFactor = {
  key: string;
  points: number;
  detail: string;
};

export type EngagementRiskResult = {
  level: EngagementRiskLevel;
  score: number;
  factors: EngagementRiskFactor[];
  signals: EngagementRiskSignals;
};

function daysBetween(later: Date, earlier: Date): number {
  const ms = later.getTime() - earlier.getTime();
  return Math.max(0, Math.floor(ms / (24 * 60 * 60 * 1000)));
}

/**
 * Score a single enrolment from pre-gathered signals (pure; unit-testable per rule).
 */
export function scoreEngagementRisk(
  signals: EngagementRiskSignals,
  thresholds: EngagementRiskThresholds = DEFAULT_ENGAGEMENT_RISK_THRESHOLDS,
  now: Date = new Date()
): EngagementRiskResult {
  void now;
  const factors: EngagementRiskFactor[] = [];
  let score = 0;

  // Rule: confirmation lag
  if (signals.confirmationLagDays !== null) {
    if (signals.confirmationLagDays >= thresholds.confirmationLagHighDays) {
      factors.push({
        key: "confirmation_lag",
        points: 3,
        detail: `Unconfirmed delivery for ${signals.confirmationLagDays}d (≥${thresholds.confirmationLagHighDays})`,
      });
      score += 3;
    } else if (signals.confirmationLagDays >= thresholds.confirmationLagMediumDays) {
      factors.push({
        key: "confirmation_lag",
        points: 2,
        detail: `Unconfirmed delivery for ${signals.confirmationLagDays}d (≥${thresholds.confirmationLagMediumDays})`,
      });
      score += 2;
    }
  }

  // Rule: quiz fails / blocked
  if (signals.hasBlockedWeek || signals.quizFailCount >= thresholds.quizFailHighCount) {
    factors.push({
      key: "quiz_fails",
      points: 3,
      detail: signals.hasBlockedWeek
        ? "Blocked on at least one week (≥2 fails)"
        : `${signals.quizFailCount} failed quiz attempts`,
    });
    score += 3;
  } else if (signals.quizFailCount >= thresholds.quizFailMediumCount) {
    factors.push({
      key: "quiz_fails",
      points: 1,
      detail: `${signals.quizFailCount} failed quiz attempt(s)`,
    });
    score += 1;
  }

  // Rule: days inactive
  if (signals.inactiveDays !== null) {
    if (signals.inactiveDays >= thresholds.inactiveCriticalDays) {
      factors.push({
        key: "inactive",
        points: 5,
        detail: `Inactive ${signals.inactiveDays}d (≥${thresholds.inactiveCriticalDays} Day-21)`,
      });
      score += 5;
    } else if (signals.inactiveDays >= thresholds.inactiveHighDays) {
      factors.push({
        key: "inactive",
        points: 4,
        detail: `Inactive ${signals.inactiveDays}d (≥${thresholds.inactiveHighDays} FR-08)`,
      });
      score += 4;
    } else if (signals.inactiveDays >= thresholds.inactiveMediumDays) {
      factors.push({
        key: "inactive",
        points: 2,
        detail: `Inactive ${signals.inactiveDays}d (≥${thresholds.inactiveMediumDays})`,
      });
      score += 2;
    }
  }

  // Rule: pause history
  const effectivePauses = Math.max(signals.pauseCount, signals.currentlyPaused ? 1 : 0);
  if (effectivePauses >= thresholds.pauseMediumCount + 1) {
    factors.push({
      key: "pause_history",
      points: 3,
      detail: `${effectivePauses} pause event(s)`,
    });
    score += 3;
  } else if (effectivePauses >= thresholds.pauseMediumCount) {
    factors.push({
      key: "pause_history",
      points: 2,
      detail: signals.currentlyPaused
        ? "Enrolment currently paused"
        : `${effectivePauses} pause event(s)`,
    });
    score += 2;
  }

  let level: EngagementRiskLevel = "low";
  if (score >= thresholds.scoreHighMin) {
    level = "high";
  } else if (score >= thresholds.scoreMediumMin) {
    level = "medium";
  }

  // Pilot SOP hard floors
  if (signals.inactiveDays !== null && signals.inactiveDays >= thresholds.inactiveHighDays) {
    level = "high";
  } else if (signals.hasBlockedWeek && level === "low") {
    level = "medium";
  }

  return { level, score, factors, signals };
}

export function computeInactiveDays(
  lastActivityAt: Date | null,
  enrolledAt: Date,
  now: Date
): number {
  const anchor = lastActivityAt ?? enrolledAt;
  return daysBetween(now, anchor);
}

export function computeConfirmationLagDays(
  oldestUnconfirmedDeliveredAt: Date | null,
  now: Date
): number | null {
  if (!oldestUnconfirmedDeliveredAt) return null;
  return daysBetween(now, oldestUnconfirmedDeliveredAt);
}

/**
 * Parse thresholds from env strings (optional overrides).
 */
export function parseEngagementRiskThresholds(env: Record<string, string | undefined>): {
  thresholds: EngagementRiskThresholds;
  overrides: string[];
} {
  const thresholds = { ...DEFAULT_ENGAGEMENT_RISK_THRESHOLDS };
  const overrides: string[] = [];
  const map: Array<[keyof EngagementRiskThresholds, string]> = [
    ["confirmationLagMediumDays", "RISK_CONFIRMATION_LAG_MEDIUM_DAYS"],
    ["confirmationLagHighDays", "RISK_CONFIRMATION_LAG_HIGH_DAYS"],
    ["inactiveMediumDays", "RISK_INACTIVE_MEDIUM_DAYS"],
    ["inactiveHighDays", "RISK_INACTIVE_HIGH_DAYS"],
    ["inactiveCriticalDays", "RISK_INACTIVE_CRITICAL_DAYS"],
    ["quizFailMediumCount", "RISK_QUIZ_FAIL_MEDIUM"],
    ["quizFailHighCount", "RISK_QUIZ_FAIL_HIGH"],
    ["pauseMediumCount", "RISK_PAUSE_MEDIUM"],
    ["scoreMediumMin", "RISK_SCORE_MEDIUM_MIN"],
    ["scoreHighMin", "RISK_SCORE_HIGH_MIN"],
  ];
  for (const [key, envKey] of map) {
    const raw = env[envKey]?.trim();
    if (!raw) continue;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) continue;
    thresholds[key] = Math.floor(n);
    overrides.push(envKey);
  }
  return { thresholds, overrides };
}
