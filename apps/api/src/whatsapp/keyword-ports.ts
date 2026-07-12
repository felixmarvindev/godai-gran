import type { PrismaClient } from "@prisma/client";
import {
  EnrolmentRepository,
  LessonLogRepository,
  QUIZ_LESSONS_PER_WEEK,
  QuizAttemptRepository,
  QuizRepository,
  QuizService,
  type EnrolmentPausePort,
  type KeywordHandlerUserLookup,
  type LessonLogPort,
  type QuizKeywordPort,
  type QuizKeywordStatus,
} from "@godai/gran";

export function createPrismaKeywordUserLookup(prisma: PrismaClient): KeywordHandlerUserLookup {
  return {
    async findByMsisdn(msisdn) {
      const user = await prisma.user.findUnique({
        where: { msisdn },
        select: { id: true },
      });
      return user;
    },
  };
}

export function createPrismaLessonLogPort(prisma: PrismaClient): LessonLogPort {
  return new LessonLogRepository(prisma);
}

export function createPrismaEnrolmentPausePort(prisma: PrismaClient): EnrolmentPausePort {
  return {
    async pauseActive(userId) {
      const result = await prisma.enrolment.updateMany({
        where: { userId, status: "active" },
        data: { status: "paused" },
      });
      return result.count > 0;
    },
    async resumePaused(userId) {
      const result = await prisma.enrolment.updateMany({
        where: { userId, status: "paused" },
        data: { status: "active" },
      });
      return result.count > 0;
    },
  };
}

/** QUIZ keyword → unlock status for WA/SMS dial hint (S5-08). */
export function createPrismaQuizKeywordPort(prisma: PrismaClient): QuizKeywordPort {
  const quizzes = new QuizRepository(prisma);
  const attempts = new QuizAttemptRepository(prisma);
  const enrolments = new EnrolmentRepository(prisma);
  const lessonLogs = new LessonLogRepository(prisma);
  const service = new QuizService(quizzes, attempts, enrolments, lessonLogs);

  return {
    async getStatus(userId: string): Promise<QuizKeywordStatus> {
      const enrolment = await enrolments.getActiveEnrolment(userId);
      if (!enrolment) {
        return { status: "unavailable" };
      }

      const preferWeek = enrolment.currentWeek;
      const candidates = [
        preferWeek,
        preferWeek - 1,
        ...Array.from({ length: 10 }, (_, i) => i + 1),
      ].filter((w, i, all) => w >= 1 && w <= 10 && all.indexOf(w) === i);

      let weekNumber = preferWeek;
      let status = await service.getUnlockStatus(userId, enrolment.courseId, preferWeek);

      for (const week of candidates) {
        const candidate = await service.getUnlockStatus(userId, enrolment.courseId, week);
        if (
          candidate.unlocked &&
          !candidate.alreadyPassed &&
          !candidate.blocked &&
          candidate.attemptsRemaining > 0
        ) {
          weekNumber = week;
          status = candidate;
          break;
        }
        if (candidate.unlocked || candidate.deliveredCount > 0) {
          weekNumber = week;
          status = candidate;
        }
      }

      if (status.alreadyPassed) {
        return { status: "already_passed", weekNumber };
      }
      if (status.blocked || status.attemptCount >= 2) {
        return { status: "blocked", weekNumber };
      }
      if (!status.unlocked) {
        return {
          status: "locked",
          weekNumber,
          deliveredCount: status.deliveredCount,
          needed: QUIZ_LESSONS_PER_WEEK,
        };
      }
      return {
        status: "ready",
        weekNumber,
        attemptsRemaining: status.attemptsRemaining,
      };
    },
  };
}
