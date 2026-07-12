import type { JobQueue } from "@godai/platform-kernel";
import { lessonReminderCutoff, LESSON_SCHEDULE_TZ } from "@godai/gran";
import {
  JOB_TYPE_REMIND_LESSON_USER,
  JOB_TYPE_SCAN_LESSON_REMINDERS,
  QUEUE_NOTIFICATIONS_BULK,
  QUEUE_SCHEDULER_LESSONS,
} from "./queue-names.js";
import { formatDateKeyInTimeZone } from "./lesson-dispatch.js";

export type ScanLessonRemindersPayload = {
  dateKey: string;
  timeZone: string;
  /** ISO cutoff — deliveries at or before this time are eligible */
  cutoffIso: string;
};

export type RemindLessonUserPayload = {
  lessonLogId: string;
  dateKey: string;
};

/**
 * Enqueue daily reminder scan (scheduler:lessons). Runs every day including weekends.
 * Idempotent per dateKey. Clock via `now`.
 */
export async function enqueueLessonReminderScan(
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
  const cutoff = lessonReminderCutoff(now, options.reminderDays);
  const correlationId = options.correlationId ?? `remind-scan:${dateKey}`;

  const result = await queue.enqueue(QUEUE_SCHEDULER_LESSONS, {
    jobType: JOB_TYPE_SCAN_LESSON_REMINDERS,
    idempotencyKey: `scan_lesson_reminders:${dateKey}`,
    correlationId,
    payload: {
      dateKey,
      timeZone,
      cutoffIso: cutoff.toISOString(),
    } satisfies ScanLessonRemindersPayload,
    maxAttempts: 3,
  });
  return { jobId: result.jobId, dateKey, cutoff };
}

/**
 * Fan-out: one remind_lesson_user job per eligible lesson log.
 */
export async function enqueueLessonReminderJobs(
  queue: JobQueue,
  lessonLogIds: string[],
  dateKey: string,
  correlationId?: string
): Promise<{ enqueued: number }> {
  let enqueued = 0;
  for (const lessonLogId of lessonLogIds) {
    await queue.enqueue(QUEUE_NOTIFICATIONS_BULK, {
      jobType: JOB_TYPE_REMIND_LESSON_USER,
      idempotencyKey: `remind_lesson:${dateKey}:${lessonLogId}`,
      correlationId: correlationId ?? `remind:${dateKey}:${lessonLogId}`,
      payload: { lessonLogId, dateKey } satisfies RemindLessonUserPayload,
      maxAttempts: 5,
    });
    enqueued += 1;
  }
  return { enqueued };
}
