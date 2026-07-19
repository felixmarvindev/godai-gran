import type { PrismaClient, RemediationStatus } from "@prisma/client";
import type { WeekBlockedEvent } from "./quiz-service.js";
import {
  allRecapLessonsConfirmed,
  missedQuestionPositions,
  parseStringIdArray,
} from "./remediation.js";
import type { QuizOption } from "./types.js";

export type RemediationPlanDto = {
  id: string;
  userId: string;
  quizId: string;
  courseId: string;
  weekNumber: number;
  status: RemediationStatus;
  missedQuestionIds: string[];
  recapLessonIds: string[];
  confirmedLessonIds: string[];
  unlockedAt: Date | null;
  completedAt: Date | null;
};

export type RecapLessonSummary = {
  id: string;
  lessonNumber: number;
  dayOfWeek: number;
  title: string;
};

function parseOptions(raw: unknown): QuizOption[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((o) => {
    const row = o as { label?: string; text?: string; is_correct?: boolean; isCorrect?: boolean };
    return {
      label: String(row.label ?? ""),
      text: String(row.text ?? ""),
      isCorrect: Boolean(row.is_correct ?? row.isCorrect),
    };
  });
}

function toDto(row: {
  id: string;
  userId: string;
  quizId: string;
  courseId: string;
  weekNumber: number;
  status: RemediationStatus;
  missedQuestionIdsJson: unknown;
  recapLessonIdsJson: unknown;
  confirmedLessonIdsJson: unknown;
  unlockedAt: Date | null;
  completedAt: Date | null;
}): RemediationPlanDto {
  return {
    id: row.id,
    userId: row.userId,
    quizId: row.quizId,
    courseId: row.courseId,
    weekNumber: row.weekNumber,
    status: row.status,
    missedQuestionIds: parseStringIdArray(row.missedQuestionIdsJson),
    recapLessonIds: parseStringIdArray(row.recapLessonIdsJson),
    confirmedLessonIds: parseStringIdArray(row.confirmedLessonIdsJson),
    unlockedAt: row.unlockedAt,
    completedAt: row.completedAt,
  };
}

/**
 * Opens remediation on week block, tracks recap confirms, unlocks one supervised retest (S9-05).
 */
export class RemediationService {
  constructor(private readonly prisma: PrismaClient) {}

  async findByUserQuiz(userId: string, quizId: string): Promise<RemediationPlanDto | null> {
    const row = await this.prisma.remediationPlan.findUnique({
      where: { userId_quizId: { userId, quizId } },
    });
    return row ? toDto(row) : null;
  }

  async isSupervisedRetestAvailable(userId: string, quizId: string): Promise<boolean> {
    const plan = await this.findByUserQuiz(userId, quizId);
    return plan?.status === "retest_unlocked";
  }

  async listRecapLessons(plan: RemediationPlanDto): Promise<RecapLessonSummary[]> {
    if (plan.recapLessonIds.length === 0) return [];
    const lessons = await this.prisma.lesson.findMany({
      where: { id: { in: plan.recapLessonIds } },
      select: { id: true, lessonNumber: true, dayOfWeek: true, title: true },
      orderBy: { dayOfWeek: "asc" },
    });
    return lessons;
  }

  /**
   * Create/refresh plan from the failing attempt's answers; clear recap confirms for re-read.
   */
  async openFromWeekBlocked(event: WeekBlockedEvent): Promise<RemediationPlanDto> {
    const questions = await this.prisma.quizQuestion.findMany({
      where: { quizId: event.quizId },
      orderBy: { position: "asc" },
    });

    const lastFail = await this.prisma.quizAttempt.findFirst({
      where: { userId: event.userId, quizId: event.quizId, passed: false },
      orderBy: { attemptNumber: "desc" },
    });

    const answers = Array.isArray(lastFail?.answersJson) ? (lastFail.answersJson as string[]) : [];

    const questionDtos = questions.map((q) => ({
      position: q.position,
      options: parseOptions(q.options),
    }));

    let missedPositions = missedQuestionPositions(questionDtos, answers);
    if (missedPositions.length === 0) {
      // Fallback when answers were not persisted (pre-S9-05 attempts): all week lessons.
      missedPositions = questions.map((q) => q.position);
    }

    const missedQuestionIds = questions
      .filter((q) => missedPositions.includes(q.position))
      .map((q) => q.id);

    const lessons = await this.prisma.lesson.findMany({
      where: {
        courseId: event.courseId,
        weekNumber: event.weekNumber,
        dayOfWeek: { in: missedPositions },
      },
      select: { id: true },
      orderBy: { dayOfWeek: "asc" },
    });
    const recapLessonIds = lessons.map((l) => l.id);

    const row = await this.prisma.remediationPlan.upsert({
      where: {
        userId_quizId: { userId: event.userId, quizId: event.quizId },
      },
      create: {
        userId: event.userId,
        quizId: event.quizId,
        courseId: event.courseId,
        weekNumber: event.weekNumber,
        status: "pending_recap",
        missedQuestionIdsJson: missedQuestionIds,
        recapLessonIdsJson: recapLessonIds,
        confirmedLessonIdsJson: [],
      },
      update: {
        status: "pending_recap",
        missedQuestionIdsJson: missedQuestionIds,
        recapLessonIdsJson: recapLessonIds,
        confirmedLessonIdsJson: [],
        unlockedAt: null,
        completedAt: null,
      },
    });

    if (recapLessonIds.length > 0) {
      await this.prisma.lessonLog.updateMany({
        where: {
          userId: event.userId,
          lessonId: { in: recapLessonIds },
        },
        data: { readConfirmedAt: null },
      });
      // Make the first recap lesson the latest delivered so reply-1 / USSD confirm targets it.
      const firstId = recapLessonIds[0];
      if (firstId) {
        await this.prisma.lessonLog.updateMany({
          where: { userId: event.userId, lessonId: firstId },
          data: { deliveredAt: new Date(), readConfirmedAt: null },
        });
      }
    }

    return toDto(row);
  }

  /**
   * Record a lesson confirm against an active pending_recap plan; unlock when all recap lessons confirmed.
   */
  async recordRecapConfirm(
    userId: string,
    lessonId: string
  ): Promise<{ plan: RemediationPlanDto; unlocked: boolean } | null> {
    const plan = await this.prisma.remediationPlan.findFirst({
      where: {
        userId,
        status: "pending_recap",
      },
      orderBy: { updatedAt: "desc" },
    });
    if (!plan) return null;

    const dto = toDto(plan);
    if (!dto.recapLessonIds.includes(lessonId)) {
      return { plan: dto, unlocked: false };
    }

    const confirmed = new Set(dto.confirmedLessonIds);
    confirmed.add(lessonId);
    const confirmedLessonIds = [...confirmed];
    const unlocked = allRecapLessonsConfirmed(dto.recapLessonIds, confirmedLessonIds);

    const updated = await this.prisma.remediationPlan.update({
      where: { id: plan.id },
      data: {
        confirmedLessonIdsJson: confirmedLessonIds,
        ...(unlocked ? { status: "retest_unlocked", unlockedAt: new Date() } : {}),
      },
    });

    if (!unlocked) {
      const remaining = dto.recapLessonIds.filter((id) => !confirmed.has(id));
      const nextId = remaining[0];
      if (nextId) {
        await this.prisma.lessonLog.updateMany({
          where: { userId, lessonId: nextId },
          data: { deliveredAt: new Date(), readConfirmedAt: null },
        });
      }
    }

    return { plan: toDto(updated), unlocked };
  }

  async markPassed(userId: string, quizId: string): Promise<void> {
    await this.prisma.remediationPlan.updateMany({
      where: {
        userId,
        quizId,
        status: { in: ["retest_unlocked", "pending_recap", "failed"] },
      },
      data: { status: "passed", completedAt: new Date() },
    });
  }

  async markRetestFailed(userId: string, quizId: string): Promise<void> {
    await this.prisma.remediationPlan.updateMany({
      where: { userId, quizId, status: "retest_unlocked" },
      data: { status: "failed", completedAt: new Date() },
    });
  }

  /** Admin override: unlock supervised retest without waiting for recap confirms. */
  async adminUnlockRetest(userId: string, quizId: string): Promise<RemediationPlanDto> {
    const existing = await this.findByUserQuiz(userId, quizId);
    if (!existing) {
      const quiz = await this.prisma.quiz.findUnique({ where: { id: quizId } });
      if (!quiz) {
        throw new Error("Quiz not found");
      }
      const created = await this.prisma.remediationPlan.create({
        data: {
          userId,
          quizId,
          courseId: quiz.courseId,
          weekNumber: quiz.weekNumber,
          status: "retest_unlocked",
          missedQuestionIdsJson: [],
          recapLessonIdsJson: [],
          confirmedLessonIdsJson: [],
          unlockedAt: new Date(),
        },
      });
      return toDto(created);
    }

    const updated = await this.prisma.remediationPlan.update({
      where: { id: existing.id },
      data: {
        status: "retest_unlocked",
        unlockedAt: new Date(),
        completedAt: null,
      },
    });
    return toDto(updated);
  }

  /** Admin clear: treat week as cleared for ops (learner still needs a pass to advance). */
  async adminClear(userId: string, quizId: string): Promise<RemediationPlanDto | null> {
    const existing = await this.findByUserQuiz(userId, quizId);
    if (!existing) return null;
    const updated = await this.prisma.remediationPlan.update({
      where: { id: existing.id },
      data: {
        status: "admin_cleared",
        unlockedAt: existing.unlockedAt ?? new Date(),
        completedAt: new Date(),
      },
    });
    // admin_cleared also allows one supervised retest (same as unlock)
    return toDto(updated);
  }
}
