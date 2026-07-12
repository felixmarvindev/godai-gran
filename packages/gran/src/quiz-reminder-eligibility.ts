import type { PrismaClient } from "@prisma/client";
import { QUIZ_LESSONS_PER_WEEK, QUIZ_MAX_ATTEMPTS, type QuizService } from "./quiz-service.js";

export type QuizReminderTarget = {
  userId: string;
  courseId: string;
  weekNumber: number;
  quizId: string;
  unlockedAt: Date;
};

/**
 * Unlock time = deliveredAt of the 5th delivered lesson for that course week.
 */
export async function resolveQuizUnlockedAt(
  prisma: PrismaClient,
  userId: string,
  courseId: string,
  weekNumber: number
): Promise<Date | null> {
  const logs = await prisma.lessonLog.findMany({
    where: {
      userId,
      deliveredAt: { not: null },
      lesson: { courseId, weekNumber },
    },
    orderBy: { deliveredAt: "asc" },
    take: QUIZ_LESSONS_PER_WEEK,
    select: { deliveredAt: true },
  });
  if (logs.length < QUIZ_LESSONS_PER_WEEK) {
    return null;
  }
  return logs[QUIZ_LESSONS_PER_WEEK - 1]?.deliveredAt ?? null;
}

/**
 * Active enrolments with unlocked-but-not-passed quizzes older than cutoff.
 * Skips paused (inactive), already passed, and max-attempts blocked.
 */
export async function listEligibleQuizReminderTargets(
  prisma: PrismaClient,
  quizService: QuizService,
  cutoff: Date
): Promise<QuizReminderTarget[]> {
  const enrolments = await prisma.enrolment.findMany({
    where: { status: "active" },
    select: { userId: true, courseId: true, currentWeek: true },
  });

  const targets: QuizReminderTarget[] = [];

  for (const enrolment of enrolments) {
    const maxWeek = Math.min(10, Math.max(1, enrolment.currentWeek));
    for (let week = 1; week <= maxWeek; week += 1) {
      const status = await quizService.getUnlockStatus(enrolment.userId, enrolment.courseId, week);
      if (!status.unlocked || !status.quiz) {
        continue;
      }
      if (status.alreadyPassed || status.blocked) {
        continue;
      }
      if (status.attemptCount >= QUIZ_MAX_ATTEMPTS || status.attemptsRemaining <= 0) {
        continue;
      }

      const unlockedAt = await resolveQuizUnlockedAt(
        prisma,
        enrolment.userId,
        enrolment.courseId,
        week
      );
      if (!unlockedAt || unlockedAt > cutoff) {
        continue;
      }

      targets.push({
        userId: enrolment.userId,
        courseId: enrolment.courseId,
        weekNumber: week,
        quizId: status.quiz.id,
        unlockedAt,
      });
    }
  }

  return targets;
}
