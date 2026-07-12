import type { PrismaClient } from "@prisma/client";
import type { MetaWhatsAppSender, SmsAdapter } from "@godai/channels";
import {
  CourseRepository,
  EnrolmentRepository,
  LessonDeliveryService,
  LessonLogRepository,
  LessonRepository,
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
import type { Env } from "../env.js";

export type LessonSchedulerHandles = {
  queue: JobQueue;
  cron: LessonCronHandle | null;
  workers: JobWorkerHandle[];
  stop(): Promise<void>;
};

/**
 * Boot lesson cron + queue workers when LESSON_CRON_ENABLED.
 * Cron only enqueues jobs; workers fan-out and call pushLessonToUser.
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
  const deliveryService = new LessonDeliveryService(
    new CourseRepository(options.prisma),
    enrolmentRepo,
    new LessonRepository(options.prisma),
    new LessonLogRepository(options.prisma)
  );

  const workers: JobWorkerHandle[] = [
    startLessonDispatchWorker(queue, () => enrolmentRepo.listActiveEnrolmentUserIds()),
    startLessonPushWorker(queue, async (userId) => {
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
    }),
  ];

  const cron = startLessonCron(queue, cronConfig, {
    onTick: (result) => {
      console.info(
        JSON.stringify({
          level: "info",
          message: result.skippedWeekend
            ? "Lesson cron skipped (weekend)"
            : "Lesson cron enqueued daily dispatch",
          dateKey: result.dateKey,
          jobId: result.jobId || null,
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
