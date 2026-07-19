import type { QuizChannel } from "@prisma/client";
import type { EnrolmentRepository } from "./enrolment-repository.js";
import type { LessonLogRepository } from "./lesson-log-repository.js";
import type { QuizAttemptRepository } from "./quiz-attempt-repository.js";
import type { QuizRepository } from "./quiz-repository.js";
import type { EnrolmentDto, QuizAttemptDto, QuizDto, QuizQuestionDto } from "./types.js";

export const QUIZ_PASS_SCORE = 4;
export const QUIZ_MAX_ATTEMPTS = 2;
export const QUIZ_LESSONS_PER_WEEK = 5;
/** One supervised remediation retest beyond the normal max (S9-05). */
export const QUIZ_REMEDIATION_RETEST_ATTEMPT = QUIZ_MAX_ATTEMPTS + 1;

export type WeekBlockedEvent = {
  userId: string;
  courseId: string;
  weekNumber: number;
  quizId: string;
};

export type OnWeekBlocked = (event: WeekBlockedEvent) => void | Promise<void>;

/** Optional remediation port for supervised retest (S9-05). */
export type QuizRemediationPort = {
  isSupervisedRetestAvailable(userId: string, quizId: string): Promise<boolean>;
  markPassed(userId: string, quizId: string): Promise<void>;
  markRetestFailed(userId: string, quizId: string): Promise<void>;
};

export type QuizUnlockStatus = {
  weekNumber: number;
  quiz: QuizDto | null;
  unlocked: boolean;
  deliveredCount: number;
  attemptCount: number;
  attemptsRemaining: number;
  alreadyPassed: boolean;
  blocked: boolean;
  /** True when a remediation plan unlocked attempt 3. */
  supervisedRetestAvailable: boolean;
};

export type SubmitQuizResult =
  | {
      ok: true;
      attempt: QuizAttemptDto;
      score: number;
      passed: boolean;
      attemptsRemaining: number;
      weekAdvanced: boolean;
      enrolment: EnrolmentDto;
      blocked: boolean;
    }
  | {
      ok: false;
      reason:
        | "no_active_enrolment"
        | "quiz_not_found"
        | "not_unlocked"
        | "already_passed"
        | "max_attempts"
        | "invalid_answers";
    };

export function scoreQuizAnswers(
  questions: QuizQuestionDto[],
  answers: ReadonlyArray<string>
): number {
  let score = 0;
  for (let i = 0; i < questions.length; i += 1) {
    const question = questions[i];
    const answer = answers[i]?.trim().toUpperCase();
    if (!question || !answer) {
      continue;
    }
    const correct = question.options.find((o) => o.isCorrect);
    if (correct && correct.label.toUpperCase() === answer) {
      score += 1;
    }
  }
  return score;
}

export class QuizService {
  constructor(
    private readonly quizzes: QuizRepository,
    private readonly attempts: QuizAttemptRepository,
    private readonly enrolments: EnrolmentRepository,
    private readonly lessonLogs: LessonLogRepository,
    private readonly onWeekBlocked?: OnWeekBlocked,
    private readonly remediation?: QuizRemediationPort
  ) {}

  async getUnlockStatus(
    userId: string,
    courseId: string,
    weekNumber: number
  ): Promise<QuizUnlockStatus> {
    const quiz = await this.quizzes.findQuizByCourseWeek(courseId, weekNumber);
    const deliveredCount = await this.lessonLogs.countDeliveredForWeek(
      userId,
      courseId,
      weekNumber
    );
    const attemptCount = quiz ? await this.attempts.countAttempts(userId, quiz.id) : 0;
    const best = quiz ? await this.attempts.findBestAttempt(userId, quiz.id) : null;
    const alreadyPassed = best?.passed === true;
    const supervisedRetestAvailable = Boolean(
      quiz &&
      !alreadyPassed &&
      attemptCount === QUIZ_MAX_ATTEMPTS &&
      (await this.remediation?.isSupervisedRetestAvailable(userId, quiz.id))
    );
    const blocked =
      !alreadyPassed && attemptCount >= QUIZ_MAX_ATTEMPTS && !supervisedRetestAvailable;

    let attemptsRemaining = Math.max(0, QUIZ_MAX_ATTEMPTS - attemptCount);
    if (supervisedRetestAvailable) {
      attemptsRemaining = 1;
    } else if (attemptCount >= QUIZ_MAX_ATTEMPTS) {
      attemptsRemaining = 0;
    }

    return {
      weekNumber,
      quiz,
      unlocked: deliveredCount >= QUIZ_LESSONS_PER_WEEK,
      deliveredCount,
      attemptCount,
      attemptsRemaining,
      alreadyPassed,
      blocked,
      supervisedRetestAvailable,
    };
  }

  async isUnlocked(userId: string, courseId: string, weekNumber: number): Promise<boolean> {
    const status = await this.getUnlockStatus(userId, courseId, weekNumber);
    return status.unlocked;
  }

  async submitAttempt(input: {
    userId: string;
    weekNumber: number;
    answers: ReadonlyArray<string>;
    channel: QuizChannel;
  }): Promise<SubmitQuizResult> {
    const enrolment = await this.enrolments.getActiveEnrolment(input.userId);
    if (!enrolment) {
      return { ok: false, reason: "no_active_enrolment" };
    }

    const status = await this.getUnlockStatus(input.userId, enrolment.courseId, input.weekNumber);
    if (!status.quiz) {
      return { ok: false, reason: "quiz_not_found" };
    }
    if (!status.unlocked) {
      return { ok: false, reason: "not_unlocked" };
    }
    if (status.alreadyPassed) {
      return { ok: false, reason: "already_passed" };
    }
    if (status.attemptCount >= QUIZ_MAX_ATTEMPTS && !status.supervisedRetestAvailable) {
      return { ok: false, reason: "max_attempts" };
    }

    const questions = await this.quizzes.listQuestions(status.quiz.id);
    if (questions.length === 0 || input.answers.length !== questions.length) {
      return { ok: false, reason: "invalid_answers" };
    }

    const score = scoreQuizAnswers(questions, input.answers);
    const passed = score >= QUIZ_PASS_SCORE;
    const attemptNumber = status.attemptCount + 1;
    const isRemediationRetest = status.supervisedRetestAvailable;

    const attempt = await this.attempts.createAttempt({
      userId: input.userId,
      quizId: status.quiz.id,
      score,
      passed,
      attemptNumber,
      channel: input.channel,
      answers: [...input.answers],
    });

    let weekAdvanced = false;
    let updated = enrolment;
    let blocked = false;

    if (passed) {
      const nextWeek = input.weekNumber + 1;
      if (enrolment.currentWeek < nextWeek) {
        updated = await this.enrolments.updateProgress(enrolment.id, {
          currentWeek: nextWeek,
          currentLesson: enrolment.currentLesson,
        });
        weekAdvanced = true;
      } else {
        weekAdvanced = enrolment.currentWeek >= nextWeek;
      }
      if (isRemediationRetest) {
        await this.remediation?.markPassed(input.userId, status.quiz.id);
      }
    } else if (isRemediationRetest) {
      blocked = true;
      await this.remediation?.markRetestFailed(input.userId, status.quiz.id);
    } else if (attemptNumber >= QUIZ_MAX_ATTEMPTS) {
      blocked = true;
      if (enrolment.currentWeek > input.weekNumber) {
        updated = await this.enrolments.updateProgress(enrolment.id, {
          currentWeek: input.weekNumber,
          currentLesson: enrolment.currentLesson,
        });
      }
      await this.onWeekBlocked?.({
        userId: input.userId,
        courseId: enrolment.courseId,
        weekNumber: input.weekNumber,
        quizId: status.quiz.id,
      });
    }

    const attemptsRemaining = passed
      ? 0
      : isRemediationRetest
        ? 0
        : Math.max(0, QUIZ_MAX_ATTEMPTS - attemptNumber);

    return {
      ok: true,
      attempt,
      score,
      passed,
      attemptsRemaining,
      weekAdvanced,
      enrolment: updated,
      blocked,
    };
  }
}
