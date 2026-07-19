import type { PrismaClient } from "@prisma/client";
import type { WhatsAppSender, SmsAdapter } from "@godai/channels";
import {
  CourseRepository,
  EngagementRiskService,
  EnrolmentRepository,
  LessonDeliveryService,
  LessonLogRepository,
  LessonRepository,
  lessonReminderCutoff,
  listReengagementTargets,
  parseEngagementRiskThresholds,
  REENGAGEMENT_INACTIVE_DAYS,
  reengagementCutoff,
} from "@godai/gran";
import type { JobQueue, JobWorkerHandle } from "@godai/platform-kernel";
import {
  createJobQueue,
  parseEngagementRiskCronConfig,
  parseLessonCronConfig,
  startEngagementRiskCron,
  startLessonCron,
  startLessonDispatchWorker,
  startLessonPushWorker,
  type EngagementRiskCronHandle,
  type LessonCronHandle,
} from "@godai/scheduler";
import type { SmsAllowlistPolicy } from "../notifications/sms-allowlist.js";
import { pushLessonToUser } from "../notifications/lesson-push.js";
import { remindLessonToUser } from "../notifications/lesson-reminder.js";
import {
  createListEligibleQuizReminders,
  remindQuizToUser,
} from "../notifications/quiz-reminder.js";
import { reengageLearner } from "../notifications/reengagement.js";
import type { Env } from "../env.js";

export type LessonSchedulerHandles = {
  queue: JobQueue;
  cron: LessonCronHandle | null;
  riskCron: EngagementRiskCronHandle | null;
  workers: JobWorkerHandle[];
  stop(): Promise<void>;
};

/**
 * Boot lesson cron + engagement risk cron + queue workers.
 * Starts when LESSON_CRON_ENABLED and/or RISK_CRON_ENABLED.
 */
export function startLessonScheduler(options: {
  env: Env;
  prisma: PrismaClient;
  smsAdapter: SmsAdapter | null;
  allowlistPolicy: SmsAllowlistPolicy;
  whatsappSender?: WhatsAppSender | null;
}): LessonSchedulerHandles | null {
  const cronConfig = parseLessonCronConfig({
    LESSON_CRON_ENABLED: options.env.LESSON_CRON_ENABLED,
    LESSON_CRON: options.env.LESSON_CRON,
    LESSON_TZ: options.env.LESSON_TZ,
  });
  const riskCronConfig = parseEngagementRiskCronConfig({
    RISK_CRON_ENABLED: options.env.RISK_CRON_ENABLED,
    RISK_CRON: options.env.RISK_CRON,
    RISK_TZ: options.env.RISK_TZ,
    LESSON_TZ: options.env.LESSON_TZ,
  });

  if (!cronConfig.enabled && !riskCronConfig.enabled) {
    return null;
  }

  const backend = options.env.QUEUE_BACKEND ?? (options.env.REDIS_URL ? "redis" : "memory");
  if (backend === "memory") {
    console.warn(
      JSON.stringify({
        level: "warn",
        message:
          "Scheduler enabled with QUEUE_BACKEND=memory — jobs enqueue but do not auto-process; use redis + REDIS_URL on staging/prod",
      })
    );
  }

  const queue = createJobQueue({
    backend,
    redisUrl: options.env.REDIS_URL,
  });

  const enrolmentRepo = new EnrolmentRepository(options.prisma);
  const lessonLogRepo = new LessonLogRepository(options.prisma);
  const deliveryService = new LessonDeliveryService(
    new CourseRepository(options.prisma),
    enrolmentRepo,
    new LessonRepository(options.prisma),
    lessonLogRepo
  );

  const { thresholds } = parseEngagementRiskThresholds({
    RISK_CONFIRMATION_LAG_MEDIUM_DAYS: options.env.RISK_CONFIRMATION_LAG_MEDIUM_DAYS,
    RISK_CONFIRMATION_LAG_HIGH_DAYS: options.env.RISK_CONFIRMATION_LAG_HIGH_DAYS,
    RISK_INACTIVE_MEDIUM_DAYS: options.env.RISK_INACTIVE_MEDIUM_DAYS,
    RISK_INACTIVE_HIGH_DAYS: options.env.RISK_INACTIVE_HIGH_DAYS,
    RISK_INACTIVE_CRITICAL_DAYS: options.env.RISK_INACTIVE_CRITICAL_DAYS,
    RISK_QUIZ_FAIL_MEDIUM: options.env.RISK_QUIZ_FAIL_MEDIUM,
    RISK_QUIZ_FAIL_HIGH: options.env.RISK_QUIZ_FAIL_HIGH,
    RISK_PAUSE_MEDIUM: options.env.RISK_PAUSE_MEDIUM,
    RISK_SCORE_MEDIUM_MIN: options.env.RISK_SCORE_MEDIUM_MIN,
    RISK_SCORE_HIGH_MIN: options.env.RISK_SCORE_HIGH_MIN,
  });
  const riskService = new EngagementRiskService(options.prisma, thresholds);

  const listEligibleQuizReminders = createListEligibleQuizReminders(options.prisma);

  const workers: JobWorkerHandle[] = [
    startLessonDispatchWorker(queue, () => enrolmentRepo.listActiveEnrolmentUserIds(), {
      listUnconfirmedLessonLogIds: async (cutoff) => {
        const logs = await lessonLogRepo.listUnconfirmedDeliveriesOlderThan(cutoff);
        return logs.map((l) => l.id);
      },
      listEligibleQuizReminders,
      scoreAllEngagementRisk: () => riskService.scoreAllActive(),
      listReengagementTargets: async () => {
        const targets = await listReengagementTargets(options.prisma, {
          inactiveDays: REENGAGEMENT_INACTIVE_DAYS,
        });
        return targets.map((t) => ({
          userId: t.userId,
          enrolmentId: t.enrolmentId,
          episodeKey: t.episodeKey,
        }));
      },
    }),
    startLessonPushWorker(
      queue,
      async (userId) => {
        await pushLessonToUser(
          options.prisma,
          deliveryService,
          options.smsAdapter,
          options.allowlistPolicy,
          userId,
          {
            respectWeekdaySchedule: true,
            whatsappSender: options.whatsappSender ?? null,
          }
        );
      },
      {
        remindLesson: async (lessonLogId) => {
          await remindLessonToUser(
            options.prisma,
            options.smsAdapter,
            options.allowlistPolicy,
            lessonLogId,
            { whatsappSender: options.whatsappSender ?? null }
          );
        },
        remindQuiz: async (userId, courseId, weekNumber) => {
          await remindQuizToUser(
            options.prisma,
            options.smsAdapter,
            options.allowlistPolicy,
            { userId, courseId, weekNumber },
            { whatsappSender: options.whatsappSender ?? null }
          );
        },
        reengage: async (userId, enrolmentId, episodeKey) => {
          const targets = await listReengagementTargets(options.prisma, {
            inactiveDays: REENGAGEMENT_INACTIVE_DAYS,
          });
          const target = targets.find(
            (t) =>
              t.userId === userId && t.enrolmentId === enrolmentId && t.episodeKey === episodeKey
          );
          if (!target) return;
          await reengageLearner(
            options.prisma,
            options.smsAdapter,
            options.allowlistPolicy,
            target,
            { whatsappSender: options.whatsappSender ?? null }
          );
        },
      }
    ),
  ];

  const cron = cronConfig.enabled
    ? startLessonCron(queue, cronConfig, {
        onTick: (result) => {
          console.info(
            JSON.stringify({
              level: "info",
              message: result.dispatch.skippedWeekend
                ? "Lesson cron: weekend (dispatch skipped); reminder scans enqueued"
                : "Lesson cron enqueued daily dispatch + lesson/quiz reminder scans",
              dateKey: result.dispatch.dateKey,
              dispatchJobId: result.dispatch.jobId || null,
              reminderJobId: result.reminders.jobId,
              reminderCutoff: result.reminders.cutoff.toISOString(),
              quizReminderJobId: result.quizReminders.jobId,
              quizReminderCutoff: result.quizReminders.cutoff.toISOString(),
              timeZone: cronConfig.timeZone,
            })
          );
        },
        onError: (error) => {
          console.error(
            JSON.stringify({
              level: "error",
              message: "Lesson cron tick failed",
              error: error instanceof Error ? error.message : String(error),
            })
          );
        },
      })
    : null;

  const riskCron = riskCronConfig.enabled
    ? startEngagementRiskCron(queue, riskCronConfig, {
        onTick: (result) => {
          console.info(
            JSON.stringify({
              level: "info",
              message: "Engagement cron enqueued risk score + re-engagement scan",
              riskJobId: result.riskJobId,
              reengagementJobId: result.reengagementJobId,
              dateKey: result.dateKey,
              timeZone: riskCronConfig.timeZone,
              reengagementCutoffExample: reengagementCutoff(new Date()).toISOString(),
            })
          );
        },
        onError: (error) => {
          console.error(
            JSON.stringify({
              level: "error",
              message: "Engagement risk cron tick failed",
              error: error instanceof Error ? error.message : String(error),
            })
          );
        },
      })
    : null;

  console.info(
    JSON.stringify({
      level: "info",
      message: "Scheduler started",
      lessonCron: cronConfig.enabled
        ? { expression: cronConfig.expression, timeZone: cronConfig.timeZone }
        : null,
      riskCron: riskCronConfig.enabled
        ? { expression: riskCronConfig.expression, timeZone: riskCronConfig.timeZone }
        : null,
      queueBackend: backend,
      reminderDays: 3,
      reminderCutoffExample: lessonReminderCutoff(new Date()).toISOString(),
    })
  );

  return {
    queue,
    cron,
    riskCron,
    workers,
    async stop() {
      cron?.stop();
      riskCron?.stop();
      await Promise.all(workers.map((w) => w.close()));
      await queue.close();
    },
  };
}
