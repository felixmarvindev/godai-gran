import type { JobQueue } from "@godai/platform-kernel";
import {
  JOB_TYPE_DISPATCH_LESSONS,
  JOB_TYPE_PUSH_LESSON_USER,
  QUEUE_NOTIFICATIONS_BULK,
  QUEUE_SCHEDULER_LESSONS,
} from "./queue-names.js";
import { isWeekdayInTimeZone, LESSON_SCHEDULE_TZ } from "@godai/gran";

export type DispatchLessonsPayload = {
  /** Calendar date key in schedule TZ, e.g. 2026-07-13 */
  dateKey: string;
  timeZone: string;
};

export type PushLessonUserPayload = {
  userId: string;
  dateKey: string;
};

/** YYYY-MM-DD in the given IANA timezone. */
export function formatDateKeyInTimeZone(date: Date, timeZone: string = LESSON_SCHEDULE_TZ): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Enqueue the daily dispatch job (scheduler:lessons).
 * Idempotent per dateKey.
 */
export async function enqueueDailyLessonDispatch(
  queue: JobQueue,
  options: {
    now?: Date;
    timeZone?: string;
    correlationId?: string;
  } = {}
): Promise<{ jobId: string; dateKey: string; skippedWeekend: boolean }> {
  const timeZone = options.timeZone ?? LESSON_SCHEDULE_TZ;
  const now = options.now ?? new Date();

  if (!isWeekdayInTimeZone(now, timeZone)) {
    return {
      jobId: "",
      dateKey: formatDateKeyInTimeZone(now, timeZone),
      skippedWeekend: true,
    };
  }

  const dateKey = formatDateKeyInTimeZone(now, timeZone);
  const correlationId = options.correlationId ?? `dispatch:${dateKey}`;
  const result = await queue.enqueue(QUEUE_SCHEDULER_LESSONS, {
    jobType: JOB_TYPE_DISPATCH_LESSONS,
    idempotencyKey: `dispatch_lessons:${dateKey}`,
    correlationId,
    payload: { dateKey, timeZone } satisfies DispatchLessonsPayload,
    maxAttempts: 3,
  });
  return { jobId: result.jobId, dateKey, skippedWeekend: false };
}

/**
 * Fan-out: one push_lesson_user job per active user on notifications:bulk.
 */
export async function enqueueLessonPushJobs(
  queue: JobQueue,
  userIds: string[],
  dateKey: string,
  correlationId?: string
): Promise<{ enqueued: number }> {
  let enqueued = 0;
  for (const userId of userIds) {
    await queue.enqueue(QUEUE_NOTIFICATIONS_BULK, {
      jobType: JOB_TYPE_PUSH_LESSON_USER,
      idempotencyKey: `push_lesson:${dateKey}:${userId}`,
      correlationId: correlationId ?? `push:${dateKey}:${userId}`,
      payload: { userId, dateKey } satisfies PushLessonUserPayload,
      maxAttempts: 5,
    });
    enqueued += 1;
  }
  return { enqueued };
}
