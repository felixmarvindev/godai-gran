import type { PrismaClient } from "@prisma/client";
import {
  computeConfirmationLagDays,
  computeInactiveDays,
  scoreEngagementRisk,
  type EngagementRiskResult,
  type EngagementRiskThresholds,
  DEFAULT_ENGAGEMENT_RISK_THRESHOLDS,
} from "./engagement-risk.js";
import { EngagementRiskRepository } from "./engagement-risk-repository.js";

export type ScoreEnrolmentResult = {
  enrolmentId: string;
  userId: string;
  result: EngagementRiskResult;
};

/**
 * Gather signals for active (+ paused) enrolments and persist risk scores (S9-02).
 */
export class EngagementRiskService {
  private readonly scores: EngagementRiskRepository;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly thresholds: EngagementRiskThresholds = DEFAULT_ENGAGEMENT_RISK_THRESHOLDS
  ) {
    this.scores = new EngagementRiskRepository(prisma);
  }

  async scoreEnrolment(
    enrolmentId: string,
    now: Date = new Date()
  ): Promise<ScoreEnrolmentResult | null> {
    const enrolment = await this.prisma.enrolment.findUnique({ where: { id: enrolmentId } });
    if (!enrolment) return null;
    if (enrolment.status !== "active" && enrolment.status !== "paused") {
      return null;
    }

    const [logs, quizAttempts, assignments, pauseAudits] = await Promise.all([
      this.prisma.lessonLog.findMany({
        where: { userId: enrolment.userId },
        select: { deliveredAt: true, readConfirmedAt: true },
      }),
      this.prisma.quizAttempt.findMany({
        where: { userId: enrolment.userId },
        select: { quizId: true, passed: true, attemptedAt: true },
      }),
      this.prisma.assignment.findMany({
        where: { userId: enrolment.userId, courseId: enrolment.courseId, submitted: true },
        select: { submittedAt: true },
      }),
      this.prisma.auditEvent.count({
        where: {
          action: "enrolment.paused",
          resourceType: "enrolment",
          resourceId: enrolment.id,
        },
      }),
    ]);

    const activityDates: Date[] = [];
    for (const l of logs) {
      if (l.readConfirmedAt) activityDates.push(l.readConfirmedAt);
      if (l.deliveredAt) activityDates.push(l.deliveredAt);
    }
    for (const a of quizAttempts) {
      activityDates.push(a.attemptedAt);
    }
    for (const a of assignments) {
      if (a.submittedAt) activityDates.push(a.submittedAt);
    }
    const lastActivity =
      activityDates.length === 0
        ? null
        : activityDates.reduce((max, d) => (d.getTime() > max.getTime() ? d : max));

    const unconfirmed = logs
      .filter((l) => l.deliveredAt && !l.readConfirmedAt)
      .map((l) => l.deliveredAt!)
      .sort((a, b) => a.getTime() - b.getTime());
    const oldestUnconfirmed = unconfirmed[0] ?? null;

    const quizFailCount = quizAttempts.filter((a) => !a.passed).length;
    const byQuiz = new Map<string, { fails: number; passed: boolean }>();
    for (const a of quizAttempts) {
      const row = byQuiz.get(a.quizId) ?? { fails: 0, passed: false };
      if (a.passed) row.passed = true;
      else row.fails += 1;
      byQuiz.set(a.quizId, row);
    }
    const hasBlockedWeek = [...byQuiz.values()].some((q) => !q.passed && q.fails >= 2);
    const signals = {
      confirmationLagDays: computeConfirmationLagDays(oldestUnconfirmed, now),
      quizFailCount,
      hasBlockedWeek,
      inactiveDays: computeInactiveDays(lastActivity, enrolment.createdAt, now),
      pauseCount: pauseAudits,
      currentlyPaused: enrolment.status === "paused",
    };

    const result = scoreEngagementRisk(signals, this.thresholds, now);
    await this.scores.upsertScore({
      enrolmentId: enrolment.id,
      userId: enrolment.userId,
      level: result.level,
      score: result.score,
      factorsJson: result.factors,
      signalsJson: result.signals,
      scoredAt: now,
    });

    return { enrolmentId: enrolment.id, userId: enrolment.userId, result };
  }

  /**
   * Score every active or paused enrolment (nightly job).
   */
  async scoreAllActive(now: Date = new Date()): Promise<{
    scored: number;
    byLevel: Record<string, number>;
  }> {
    const enrolments = await this.prisma.enrolment.findMany({
      where: { status: { in: ["active", "paused"] } },
      select: { id: true },
    });

    const byLevel: Record<string, number> = { low: 0, medium: 0, high: 0 };
    let scored = 0;
    for (const e of enrolments) {
      const row = await this.scoreEnrolment(e.id, now);
      if (!row) continue;
      scored += 1;
      byLevel[row.result.level] = (byLevel[row.result.level] ?? 0) + 1;
    }
    return { scored, byLevel };
  }
}
