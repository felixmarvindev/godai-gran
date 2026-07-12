import type { JobQueue, JobWorkerHandle } from "@godai/platform-kernel";
import {
  JOB_TYPE_DISPATCH_LESSONS,
  JOB_TYPE_PUSH_LESSON_USER,
  QUEUE_NOTIFICATIONS_BULK,
  QUEUE_SCHEDULER_LESSONS,
} from "./queue-names.js";
import {
  enqueueLessonPushJobs,
  type DispatchLessonsPayload,
  type PushLessonUserPayload,
} from "./lesson-dispatch.js";

export type ListActiveEnrolmentUserIds = () => Promise<string[]>;

export type PushLessonForUser = (userId: string, dateKey: string) => Promise<void>;

/**
 * Worker: dispatch_lessons → fan-out push_lesson_user jobs.
 */
export function startLessonDispatchWorker(
  queue: JobQueue,
  listActiveUserIds: ListActiveEnrolmentUserIds,
  options?: { concurrency?: number }
): JobWorkerHandle {
  return queue.process(
    QUEUE_SCHEDULER_LESSONS,
    async (job) => {
      if (job.jobType !== JOB_TYPE_DISPATCH_LESSONS) {
        return;
      }
      const payload = job.payload as DispatchLessonsPayload;
      const userIds = await listActiveUserIds();
      await enqueueLessonPushJobs(queue, userIds, payload.dateKey, job.correlationId);
    },
    { concurrency: options?.concurrency ?? 2 }
  );
}

/**
 * Worker: push_lesson_user → call domain push (injected).
 */
export function startLessonPushWorker(
  queue: JobQueue,
  pushLesson: PushLessonForUser,
  options?: { concurrency?: number }
): JobWorkerHandle {
  return queue.process(
    QUEUE_NOTIFICATIONS_BULK,
    async (job) => {
      if (job.jobType !== JOB_TYPE_PUSH_LESSON_USER) {
        return;
      }
      const payload = job.payload as PushLessonUserPayload;
      await pushLesson(payload.userId, payload.dateKey);
    },
    { concurrency: options?.concurrency ?? 5 }
  );
}
