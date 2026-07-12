import type { JobQueue, JobWorkerHandle } from "@godai/platform-kernel";
import {
  JOB_TYPE_DISPATCH_LESSONS,
  JOB_TYPE_PUSH_LESSON_USER,
  JOB_TYPE_REMIND_LESSON_USER,
  JOB_TYPE_SCAN_LESSON_REMINDERS,
  QUEUE_NOTIFICATIONS_BULK,
  QUEUE_SCHEDULER_LESSONS,
} from "./queue-names.js";
import {
  enqueueLessonPushJobs,
  type DispatchLessonsPayload,
  type PushLessonUserPayload,
} from "./lesson-dispatch.js";
import {
  enqueueLessonReminderJobs,
  type RemindLessonUserPayload,
  type ScanLessonRemindersPayload,
} from "./lesson-reminders.js";

export type ListActiveEnrolmentUserIds = () => Promise<string[]>;

export type PushLessonForUser = (userId: string, dateKey: string) => Promise<void>;

export type ListUnconfirmedLessonLogIds = (cutoff: Date) => Promise<string[]>;

export type RemindLessonForLog = (lessonLogId: string, dateKey: string) => Promise<void>;

/**
 * Worker: dispatch_lessons → fan-out push; scan_lesson_reminders → fan-out remind.
 * Single handler per queue (MemoryJobQueue / BullMQ).
 */
export function startLessonDispatchWorker(
  queue: JobQueue,
  listActiveUserIds: ListActiveEnrolmentUserIds,
  options?: {
    concurrency?: number;
    listUnconfirmedLessonLogIds?: ListUnconfirmedLessonLogIds;
  }
): JobWorkerHandle {
  return queue.process(
    QUEUE_SCHEDULER_LESSONS,
    async (job) => {
      if (job.jobType === JOB_TYPE_DISPATCH_LESSONS) {
        const payload = job.payload as DispatchLessonsPayload;
        const userIds = await listActiveUserIds();
        await enqueueLessonPushJobs(queue, userIds, payload.dateKey, job.correlationId);
        return;
      }
      if (job.jobType === JOB_TYPE_SCAN_LESSON_REMINDERS) {
        const payload = job.payload as ScanLessonRemindersPayload;
        const list = options?.listUnconfirmedLessonLogIds;
        if (!list) return;
        const lessonLogIds = await list(new Date(payload.cutoffIso));
        await enqueueLessonReminderJobs(queue, lessonLogIds, payload.dateKey, job.correlationId);
      }
    },
    { concurrency: options?.concurrency ?? 2 }
  );
}

/**
 * Worker: push_lesson_user + remind_lesson_user on notifications:bulk.
 */
export function startLessonPushWorker(
  queue: JobQueue,
  pushLesson: PushLessonForUser,
  options?: {
    concurrency?: number;
    remindLesson?: RemindLessonForLog;
  }
): JobWorkerHandle {
  return queue.process(
    QUEUE_NOTIFICATIONS_BULK,
    async (job) => {
      if (job.jobType === JOB_TYPE_PUSH_LESSON_USER) {
        const payload = job.payload as PushLessonUserPayload;
        await pushLesson(payload.userId, payload.dateKey);
        return;
      }
      if (job.jobType === JOB_TYPE_REMIND_LESSON_USER) {
        const remind = options?.remindLesson;
        if (!remind) return;
        const payload = job.payload as RemindLessonUserPayload;
        await remind(payload.lessonLogId, payload.dateKey);
      }
    },
    { concurrency: options?.concurrency ?? 5 }
  );
}
