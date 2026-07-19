/** ADR-006 Phase 1 queue names */
export const QUEUE_NOTIFICATIONS_HIGH = "notifications:high" as const;
export const QUEUE_NOTIFICATIONS_BULK = "notifications:bulk" as const;
export const QUEUE_WEBHOOKS_INGRESS = "webhooks:ingress" as const;
export const QUEUE_SCHEDULER_LESSONS = "scheduler:lessons" as const;

export const SCHEDULER_QUEUES = [
  QUEUE_NOTIFICATIONS_HIGH,
  QUEUE_NOTIFICATIONS_BULK,
  QUEUE_WEBHOOKS_INGRESS,
  QUEUE_SCHEDULER_LESSONS,
] as const;

export type SchedulerQueueName = (typeof SCHEDULER_QUEUES)[number];

/** Scaffold / health job for worker boot checks */
export const JOB_TYPE_NOOP = "noop" as const;
export const JOB_TYPE_DISPATCH_LESSONS = "dispatch_lessons" as const;
export const JOB_TYPE_PUSH_LESSON_USER = "push_lesson_user" as const;
export const JOB_TYPE_SCAN_LESSON_REMINDERS = "scan_lesson_reminders" as const;
export const JOB_TYPE_REMIND_LESSON_USER = "remind_lesson_user" as const;
export const JOB_TYPE_SCAN_QUIZ_REMINDERS = "scan_quiz_reminders" as const;
export const JOB_TYPE_REMIND_QUIZ_USER = "remind_quiz_user" as const;
export const JOB_TYPE_SCORE_ENGAGEMENT_RISK = "score_engagement_risk" as const;
export const JOB_TYPE_SCAN_REENGAGEMENT = "scan_reengagement" as const;
export const JOB_TYPE_REENGAGE_USER = "reengage_user" as const;
