import type { PrismaClient } from "@prisma/client";
import type { SmsAdapter, WhatsAppSender } from "@godai/channels";
import type { UssdQuizLookupResult, UssdQuizPort, UssdQuizSubmitResult } from "@godai/channels";
import {
  EnrolmentRepository,
  LessonLogRepository,
  QUIZ_LESSONS_PER_WEEK,
  QuizAttemptRepository,
  QuizRepository,
  QuizService,
  RemediationService,
  type QuizRemediationPort,
} from "@godai/gran";
import type { SmsAllowlistPolicy } from "../notifications/sms-allowlist.js";
import { notifyQuizResult } from "../notifications/quiz-result.js";
import { createOnWeekBlockedHandler } from "../notifications/week-blocked.js";
import type { DomainEventPublisher } from "../events/domain-event-publisher.js";

export type CreateUssdQuizPortOptions = {
  smsAdapter?: SmsAdapter | null;
  allowlistPolicy?: SmsAllowlistPolicy;
  whatsappSender?: WhatsAppSender | null;
  domainEvents?: DomainEventPublisher;
};

function createQuizRemediationPort(prisma: PrismaClient): QuizRemediationPort {
  const remediation = new RemediationService(prisma);
  return {
    isSupervisedRetestAvailable: (userId, quizId) =>
      remediation.isSupervisedRetestAvailable(userId, quizId),
    markPassed: (userId, quizId) => remediation.markPassed(userId, quizId),
    markRetestFailed: (userId, quizId) => remediation.markRetestFailed(userId, quizId),
  };
}

/**
 * Resolve the week to quiz: first unlocked week that is not passed/blocked.
 */
async function resolveQuizWeek(
  service: QuizService,
  userId: string,
  courseId: string,
  preferWeek: number
): Promise<{ weekNumber: number; status: Awaited<ReturnType<QuizService["getUnlockStatus"]>> }> {
  const candidates = [
    preferWeek,
    preferWeek - 1,
    ...Array.from({ length: 10 }, (_, i) => i + 1),
  ].filter((w, i, all) => w >= 1 && w <= 10 && all.indexOf(w) === i);

  let fallbackWeek = preferWeek;
  let fallbackStatus = await service.getUnlockStatus(userId, courseId, preferWeek);

  for (const week of candidates) {
    const status = await service.getUnlockStatus(userId, courseId, week);
    if (
      status.unlocked &&
      !status.alreadyPassed &&
      !status.blocked &&
      status.attemptsRemaining > 0
    ) {
      return { weekNumber: week, status };
    }
    if (status.unlocked || status.deliveredCount > 0) {
      fallbackWeek = week;
      fallbackStatus = status;
    }
  }

  return { weekNumber: fallbackWeek, status: fallbackStatus };
}

export function createUssdQuizPort(
  prisma: PrismaClient,
  options?: CreateUssdQuizPortOptions
): UssdQuizPort {
  const quizzes = new QuizRepository(prisma);
  const attempts = new QuizAttemptRepository(prisma);
  const enrolments = new EnrolmentRepository(prisma);
  const lessonLogs = new LessonLogRepository(prisma);
  const smsAdapter = options?.smsAdapter ?? null;
  const allowlistPolicy = options?.allowlistPolicy ?? {
    nodeEnv: process.env.NODE_ENV ?? "development",
    allowlist: [],
  };
  const whatsappSender = options?.whatsappSender ?? null;
  const domainEvents = options?.domainEvents;

  const service = new QuizService(
    quizzes,
    attempts,
    enrolments,
    lessonLogs,
    createOnWeekBlockedHandler(prisma, { smsAdapter, allowlistPolicy, whatsappSender }),
    createQuizRemediationPort(prisma)
  );

  return {
    async getQuizForUser(userId: string): Promise<UssdQuizLookupResult> {
      const enrolment = await enrolments.getActiveEnrolment(userId);
      if (!enrolment) {
        return { status: "no_enrolment" };
      }

      const { weekNumber, status } = await resolveQuizWeek(
        service,
        userId,
        enrolment.courseId,
        enrolment.currentWeek
      );

      if (status.alreadyPassed) {
        return { status: "already_passed", weekNumber };
      }
      if (status.blocked) {
        return { status: "blocked", weekNumber };
      }
      if (!status.unlocked || !status.quiz) {
        return {
          status: "locked",
          weekNumber,
          deliveredCount: status.deliveredCount,
          needed: QUIZ_LESSONS_PER_WEEK,
        };
      }

      const course = await prisma.course.findUnique({ where: { id: enrolment.courseId } });
      const questions = await quizzes.listQuestions(status.quiz.id);
      if (questions.length === 0) {
        return { status: "not_found" };
      }

      return {
        status: "ready",
        quiz: {
          weekNumber,
          quizId: status.quiz.id,
          courseTitle: course?.title ?? "Course",
          attemptsRemaining: status.attemptsRemaining,
          questions: questions.map((q) => ({
            position: q.position,
            prompt: q.prompt,
            options: q.options.map((o) => ({ label: o.label, text: o.text })),
          })),
        },
      };
    },

    async submitAnswers(
      userId: string,
      weekNumber: number,
      answers: string[]
    ): Promise<UssdQuizSubmitResult | { status: "error"; reason: string }> {
      const result = await service.submitAttempt({
        userId,
        weekNumber,
        answers,
        channel: "ussd",
      });

      if (!result.ok) {
        return { status: "error", reason: result.reason };
      }

      if (result.passed && domainEvents) {
        await domainEvents.quizPassed({
          userId,
          quizId: result.attempt.quizId,
          weekNumber,
          score: result.score,
          maxScore: 5,
        });
      }

      await notifyQuizResult(prisma, smsAdapter, allowlistPolicy, {
        userId,
        quizId: result.attempt.quizId,
        weekNumber,
        score: result.score,
        passed: result.passed,
        attemptNumber: result.attempt.attemptNumber,
        attemptsRemaining: result.attemptsRemaining,
      });

      return {
        score: result.score,
        passed: result.passed,
        attemptsRemaining: result.attemptsRemaining,
        blocked: result.blocked,
        weekAdvanced: result.weekAdvanced,
        weekNumber,
      };
    },
  };
}
