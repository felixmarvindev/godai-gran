import type { JobQueue, JobWorkerHandle } from "@godai/platform-kernel";
import {
  JOB_TYPE_DISPATCH_LESSONS,
  JOB_TYPE_PUSH_LESSON_USER,
  JOB_TYPE_REMIND_LESSON_USER,
  JOB_TYPE_REMIND_QUIZ_USER,
  JOB_TYPE_SCAN_LESSON_REMINDERS,
  JOB_TYPE_SCAN_QUIZ_REMINDERS,
  JOB_TYPE_SCORE_ENGAGEMENT_RISK,
  JOB_TYPE_SCAN_REENGAGEMENT,
  JOB_TYPE_REENGAGE_USER,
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
import {
  enqueueQuizReminderJobs,
  type QuizReminderJobTarget,
  type RemindQuizUserPayload,
  type ScanQuizRemindersPayload,
} from "./quiz-reminders.js";
import {
  enqueueReengagementJobs,
  type ReengageUserPayload,
  type ReengagementJobTarget,
  type ScanReengagementPayload,
} from "./reengagement-jobs.js";

export type ListActiveEnrolmentUserIds = () => Promise<string[]>;

export type PushLessonForUser = (userId: string, dateKey: string) => Promise<void>;

export type ListUnconfirmedLessonLogIds = (cutoff: Date) => Promise<string[]>;

export type RemindLessonForLog = (lessonLogId: string, dateKey: string) => Promise<void>;

export type ListEligibleQuizReminders = (cutoff: Date) => Promise<QuizReminderJobTarget[]>;

export type RemindQuizForUser = (
  userId: string,
  courseId: string,
  weekNumber: number,
  dateKey: string
) => Promise<void>;

export type ScoreAllEngagementRisk = () => Promise<{
  scored: number;
  byLevel: Record<string, number>;
}>;

export type ListReengagementTargets = (cutoff: Date) => Promise<ReengagementJobTarget[]>;

export type ReengageForEnrolment = (
  userId: string,
  enrolmentId: string,
  episodeKey: string,
  dateKey: string
) => Promise<void>;

/**
 * Worker: dispatch_lessons → fan-out push; scan_*_reminders → fan-out remind;
 * score_engagement_risk → persist nightly risk scores (S9-02);
 * scan_reengagement → fan-out reengage_user (S9-03).
 */
export function startLessonDispatchWorker(
  queue: JobQueue,
  listActiveUserIds: ListActiveEnrolmentUserIds,
  options?: {
    concurrency?: number;
    listUnconfirmedLessonLogIds?: ListUnconfirmedLessonLogIds;
    listEligibleQuizReminders?: ListEligibleQuizReminders;
    scoreAllEngagementRisk?: ScoreAllEngagementRisk;
    listReengagementTargets?: ListReengagementTargets;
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
        return;
      }
      if (job.jobType === JOB_TYPE_SCAN_QUIZ_REMINDERS) {
        const payload = job.payload as ScanQuizRemindersPayload;
        const list = options?.listEligibleQuizReminders;
        if (!list) return;
        const targets = await list(new Date(payload.cutoffIso));
        await enqueueQuizReminderJobs(queue, targets, payload.dateKey, job.correlationId);
        return;
      }
      if (job.jobType === JOB_TYPE_SCORE_ENGAGEMENT_RISK) {
        const scoreAll = options?.scoreAllEngagementRisk;
        if (!scoreAll) return;
        const result = await scoreAll();
        console.info(
          JSON.stringify({
            level: "info",
            message: "Engagement risk scores updated",
            scored: result.scored,
            byLevel: result.byLevel,
            correlationId: job.correlationId,
          })
        );
        return;
      }
      if (job.jobType === JOB_TYPE_SCAN_REENGAGEMENT) {
        const list = options?.listReengagementTargets;
        if (!list) return;
        const payload = job.payload as ScanReengagementPayload;
        const targets = await list(new Date(payload.cutoffIso));
        await enqueueReengagementJobs(queue, targets, payload.dateKey, job.correlationId);
      }
    },
    { concurrency: options?.concurrency ?? 2 }
  );
}

/**
 * Worker: push_lesson_user + remind_* + reengage_user on notifications:bulk.
 */
export function startLessonPushWorker(
  queue: JobQueue,
  pushLesson: PushLessonForUser,
  options?: {
    concurrency?: number;
    remindLesson?: RemindLessonForLog;
    remindQuiz?: RemindQuizForUser;
    reengage?: ReengageForEnrolment;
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
        return;
      }
      if (job.jobType === JOB_TYPE_REMIND_QUIZ_USER) {
        const remind = options?.remindQuiz;
        if (!remind) return;
        const payload = job.payload as RemindQuizUserPayload;
        await remind(payload.userId, payload.courseId, payload.weekNumber, payload.dateKey);
        return;
      }
      if (job.jobType === JOB_TYPE_REENGAGE_USER) {
        const reengage = options?.reengage;
        if (!reengage) return;
        const payload = job.payload as ReengageUserPayload;
        await reengage(payload.userId, payload.enrolmentId, payload.episodeKey, payload.dateKey);
      }
    },
    { concurrency: options?.concurrency ?? 5 }
  );
}
