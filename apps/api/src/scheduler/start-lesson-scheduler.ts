import type { PrismaClient } from "@prisma/client";
import type { MetaWhatsAppSender, SmsAdapter } from "@godai/channels";
import {
  CourseRepository,
  EnrolmentRepository,
  LessonDeliveryService,
  LessonLogRepository,
  LessonRepository,
  lessonReminderCutoff,
} from "@godai/gran";
import type { JobQueue, JobWorkerHandle } from "@godai/platform-kernel";
import {
  createJobQueue,
  parseLessonCronConfig,
  startLessonCron,
  startLessonDispatchWorker,
  startLessonPushWorker,
  type LessonCronHandle,
} from "@godai/scheduler";
import type { SmsAllowlistPolicy } from "../notifications/sms-allowlist.js";
import { pushLessonToUser } from "../notifications/lesson-push.js";
import { remindLessonToUser } from "../notifications/lesson-reminder.js";
import {
  createListEligibleQuizReminders,
  remindQuizToUser,
} from "../notifications/quiz-reminder.js";
import type { Env } from "../env.js";

export type LessonSchedulerHandles = {
  queue: JobQueue;
  cron: LessonCronHandle | null;
  workers: JobWorkerHandle[];
  stop(): Promise<void>;
};

/**
 * Boot lesson cron + queue workers when LESSON_CRON_ENABLED.
 * Cron enqueues daily dispatch + lesson/quiz reminder scans; workers fan-out and push/remind.
 */
export function startLessonScheduler(options: {
  env: Env;
  prisma: PrismaClient;
  smsAdapter: SmsAdapter | null;
  allowlistPolicy: SmsAllowlistPolicy;
  whatsappSender?: MetaWhatsAppSender | null;
}): LessonSchedulerHandles | null {
  const cronConfig = parseLessonCronConfig({
    LESSON_CRON_ENABLED: options.env.LESSON_CRON_ENABLED,
    LESSON_CRON: options.env.LESSON_CRON,
    LESSON_TZ: options.env.LESSON_TZ,
  });

  if (!cronConfig.enabled) {
    return null;
  }

  const backend = options.env.QUEUE_BACKEND ?? (options.env.REDIS_URL ? "redis" : "memory");
  if (backend === "memory") {
    console.warn(
      JSON.stringify({
        level: "warn",
        message:
          "Lesson cron enabled with QUEUE_BACKEND=memory — jobs enqueue but do not auto-process; use redis + REDIS_URL on staging/prod",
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

  const listEligibleQuizReminders = createListEligibleQuizReminders(options.prisma);

  const workers: JobWorkerHandle[] = [
    startLessonDispatchWorker(queue, () => enrolmentRepo.listActiveEnrolmentUserIds(), {
      listUnconfirmedLessonLogIds: async (cutoff) => {
        const logs = await lessonLogRepo.listUnconfirmedDeliveriesOlderThan(cutoff);
        return logs.map((l) => l.id);
      },
      listEligibleQuizReminders,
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
      }
    ),
  ];

  const cron = startLessonCron(queue, cronConfig, {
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
  });

  console.info(
    JSON.stringify({
      level: "info",
      message: "Lesson scheduler started",
      expression: cronConfig.expression,
      timeZone: cronConfig.timeZone,
      queueBackend: backend,
      reminderDays: 3,
      reminderCutoffExample: lessonReminderCutoff(new Date()).toISOString(),
    })
  );

  return {
    queue,
    cron,
    workers,
    async stop() {
      cron?.stop();
      await Promise.all(workers.map((w) => w.close()));
      await queue.close();
    },
  };
}
