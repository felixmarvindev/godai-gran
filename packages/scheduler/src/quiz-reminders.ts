import type { JobQueue } from "@godai/platform-kernel";
import { quizReminderCutoff, LESSON_SCHEDULE_TZ } from "@godai/gran";
import {
  JOB_TYPE_REMIND_QUIZ_USER,
  JOB_TYPE_SCAN_QUIZ_REMINDERS,
  QUEUE_NOTIFICATIONS_BULK,
  QUEUE_SCHEDULER_LESSONS,
} from "./queue-names.js";
import { formatDateKeyInTimeZone } from "./lesson-dispatch.js";

export type ScanQuizRemindersPayload = {
  dateKey: string;
  timeZone: string;
  /** ISO cutoff — quiz unlocks at or before this time are eligible */
  cutoffIso: string;
};

export type RemindQuizUserPayload = {
  userId: string;
  courseId: string;
  weekNumber: number;
  dateKey: string;
};

export type QuizReminderJobTarget = {
  userId: string;
  courseId: string;
  weekNumber: number;
};

/**
 * Enqueue daily quiz reminder scan (scheduler:lessons). Idempotent per dateKey.
 */
export async function enqueueQuizReminderScan(
  queue: JobQueue,
  options: {
    now?: Date;
    timeZone?: string;
    correlationId?: string;
    reminderDays?: number;
  } = {}
): Promise<{ jobId: string; dateKey: string; cutoff: Date }> {
  const timeZone = options.timeZone ?? LESSON_SCHEDULE_TZ;
  const now = options.now ?? new Date();
  const dateKey = formatDateKeyInTimeZone(now, timeZone);
  const cutoff = quizReminderCutoff(now, options.reminderDays);
  const correlationId = options.correlationId ?? `quiz-remind-scan:${dateKey}`;

  const result = await queue.enqueue(QUEUE_SCHEDULER_LESSONS, {
    jobType: JOB_TYPE_SCAN_QUIZ_REMINDERS,
    idempotencyKey: `scan_quiz_reminders:${dateKey}`,
    correlationId,
    payload: {
      dateKey,
      timeZone,
      cutoffIso: cutoff.toISOString(),
    } satisfies ScanQuizRemindersPayload,
    maxAttempts: 3,
  });
  return { jobId: result.jobId, dateKey, cutoff };
}

/**
 * Fan-out: one remind_quiz_user job per eligible unlocked week.
 */
export async function enqueueQuizReminderJobs(
  queue: JobQueue,
  targets: QuizReminderJobTarget[],
  dateKey: string,
  correlationId?: string
): Promise<{ enqueued: number }> {
  let enqueued = 0;
  for (const target of targets) {
    await queue.enqueue(QUEUE_NOTIFICATIONS_BULK, {
      jobType: JOB_TYPE_REMIND_QUIZ_USER,
      idempotencyKey: `remind_quiz:${dateKey}:${target.userId}:${target.courseId}:w${target.weekNumber}`,
      correlationId:
        correlationId ?? `quiz-remind:${dateKey}:${target.userId}:w${target.weekNumber}`,
      payload: {
        userId: target.userId,
        courseId: target.courseId,
        weekNumber: target.weekNumber,
        dateKey,
      } satisfies RemindQuizUserPayload,
      maxAttempts: 5,
    });
    enqueued += 1;
  }
  return { enqueued };
}
