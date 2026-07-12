import cron from "node-cron";
import type { JobQueue } from "@godai/platform-kernel";
import { LESSON_SCHEDULE_TZ } from "@godai/gran";
import { enqueueDailyLessonDispatch } from "./lesson-dispatch.js";

export const DEFAULT_LESSON_CRON = "0 8 * * 1-5" as const;

export type LessonCronConfig = {
  /** Standard cron (node-cron). Default Mon–Fri 08:00. */
  expression: string;
  timeZone: string;
  enabled: boolean;
};

export type LessonCronHandle = {
  stop(): void;
};

/**
 * Parse lesson cron env. Defaults: disabled, Africa/Nairobi, Mon–Fri 08:00.
 */
export function parseLessonCronConfig(env: {
  LESSON_CRON_ENABLED?: string;
  LESSON_CRON?: string;
  LESSON_TZ?: string;
}): LessonCronConfig {
  const enabled =
    env.LESSON_CRON_ENABLED === "1" || env.LESSON_CRON_ENABLED?.toLowerCase() === "true";
  return {
    enabled,
    expression: env.LESSON_CRON?.trim() || DEFAULT_LESSON_CRON,
    timeZone: env.LESSON_TZ?.trim() || LESSON_SCHEDULE_TZ,
  };
}

/**
 * Start node-cron that enqueues daily dispatch (does not push lessons inline).
 */
export function startLessonCron(
  queue: JobQueue,
  config: LessonCronConfig,
  options?: {
    onTick?: (result: Awaited<ReturnType<typeof enqueueDailyLessonDispatch>>) => void;
    onError?: (error: unknown) => void;
  }
): LessonCronHandle | null {
  if (!config.enabled) {
    return null;
  }

  if (!cron.validate(config.expression)) {
    throw new Error(`Invalid LESSON_CRON expression: ${config.expression}`);
  }

  const task = cron.schedule(
    config.expression,
    () => {
      void (async () => {
        try {
          const result = await enqueueDailyLessonDispatch(queue, {
            timeZone: config.timeZone,
          });
          options?.onTick?.(result);
        } catch (error) {
          options?.onError?.(error);
        }
      })();
    },
    { timezone: config.timeZone }
  );

  return {
    stop() {
      task.stop();
    },
  };
}
