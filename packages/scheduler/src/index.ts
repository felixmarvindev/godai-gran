/** Lesson delivery workers — BullMQ jobs (ADR-006) */
export const SCHEDULER_MODULE = "scheduler" as const;

export {
  QUEUE_NOTIFICATIONS_BULK,
  QUEUE_NOTIFICATIONS_HIGH,
  QUEUE_SCHEDULER_LESSONS,
  QUEUE_WEBHOOKS_INGRESS,
  SCHEDULER_QUEUES,
  JOB_TYPE_NOOP,
  JOB_TYPE_DISPATCH_LESSONS,
  JOB_TYPE_PUSH_LESSON_USER,
  JOB_TYPE_SCAN_LESSON_REMINDERS,
  JOB_TYPE_REMIND_LESSON_USER,
  JOB_TYPE_SCAN_QUIZ_REMINDERS,
  JOB_TYPE_REMIND_QUIZ_USER,
  JOB_TYPE_SCORE_ENGAGEMENT_RISK,
  JOB_TYPE_SCAN_REENGAGEMENT,
  JOB_TYPE_REENGAGE_USER,
  type SchedulerQueueName,
} from "./queue-names.js";

export { MemoryJobQueue } from "./memory-job-queue.js";
export { BullmqJobQueue, redisConnectionFromUrl } from "./bullmq-job-queue.js";
export { createJobQueue, type CreateJobQueueOptions } from "./create-job-queue.js";
export { startNoopLessonWorker, enqueueNoopJob } from "./noop-worker.js";
export {
  enqueueDailyLessonDispatch,
  enqueueLessonPushJobs,
  formatDateKeyInTimeZone,
  type DispatchLessonsPayload,
  type PushLessonUserPayload,
} from "./lesson-dispatch.js";
export {
  enqueueLessonReminderScan,
  enqueueLessonReminderJobs,
  type ScanLessonRemindersPayload,
  type RemindLessonUserPayload,
} from "./lesson-reminders.js";
export {
  enqueueQuizReminderScan,
  enqueueQuizReminderJobs,
  type ScanQuizRemindersPayload,
  type RemindQuizUserPayload,
  type QuizReminderJobTarget,
} from "./quiz-reminders.js";
export {
  DEFAULT_LESSON_CRON,
  parseLessonCronConfig,
  startLessonCron,
  type LessonCronConfig,
  type LessonCronHandle,
  type LessonCronTickResult,
} from "./lesson-cron.js";
export {
  startLessonDispatchWorker,
  startLessonPushWorker,
  type ListActiveEnrolmentUserIds,
  type ListUnconfirmedLessonLogIds,
  type ListEligibleQuizReminders,
  type PushLessonForUser,
  type RemindLessonForLog,
  type RemindQuizForUser,
  type ScoreAllEngagementRisk,
  type ListReengagementTargets,
  type ReengageForEnrolment,
} from "./lesson-workers.js";
export {
  DEFAULT_ENGAGEMENT_RISK_CRON,
  enqueueEngagementRiskScoreJob,
  parseEngagementRiskCronConfig,
  startEngagementRiskCron,
  type EngagementRiskCronConfig,
  type EngagementRiskCronHandle,
  type EngagementRiskCronTickResult,
  type ScoreEngagementRiskPayload,
} from "./engagement-risk-cron.js";
export {
  enqueueReengagementScan,
  enqueueReengagementJobs,
  type ScanReengagementPayload,
  type ReengageUserPayload,
  type ReengagementJobTarget,
} from "./reengagement-jobs.js";
