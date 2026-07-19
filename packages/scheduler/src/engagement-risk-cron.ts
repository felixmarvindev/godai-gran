import cron from "node-cron";
import type { JobQueue } from "@godai/platform-kernel";
import { LESSON_SCHEDULE_TZ } from "@godai/gran";
import { QUEUE_SCHEDULER_LESSONS, JOB_TYPE_SCORE_ENGAGEMENT_RISK } from "./queue-names.js";
import { formatDateKeyInTimeZone } from "./lesson-dispatch.js";

/** Default: 02:00 Africa/Nairobi daily */
export const DEFAULT_ENGAGEMENT_RISK_CRON = "0 2 * * *" as const;

export type EngagementRiskCronConfig = {
  expression: string;
  timeZone: string;
  enabled: boolean;
};

export type EngagementRiskCronHandle = {
  stop(): void;
};

export type ScoreEngagementRiskPayload = {
  dateKey: string;
  triggeredAt: string;
};

export function parseEngagementRiskCronConfig(env: {
  RISK_CRON_ENABLED?: string;
  RISK_CRON?: string;
  RISK_TZ?: string;
  LESSON_TZ?: string;
}): EngagementRiskCronConfig {
  const enabled = env.RISK_CRON_ENABLED === "1" || env.RISK_CRON_ENABLED?.toLowerCase() === "true";
  return {
    enabled,
    expression: env.RISK_CRON?.trim() || DEFAULT_ENGAGEMENT_RISK_CRON,
    timeZone: env.RISK_TZ?.trim() || env.LESSON_TZ?.trim() || LESSON_SCHEDULE_TZ,
  };
}

export async function enqueueEngagementRiskScoreJob(
  queue: JobQueue,
  options: { now?: Date; timeZone?: string; correlationId?: string } = {}
): Promise<{ jobId: string; dateKey: string }> {
  const timeZone = options.timeZone ?? LESSON_SCHEDULE_TZ;
  const now = options.now ?? new Date();
  const dateKey = formatDateKeyInTimeZone(now, timeZone);
  const correlationId = options.correlationId ?? `risk-score:${dateKey}`;
  const payload: ScoreEngagementRiskPayload = {
    dateKey,
    triggeredAt: now.toISOString(),
  };
  const { jobId } = await queue.enqueue(QUEUE_SCHEDULER_LESSONS, {
    jobType: JOB_TYPE_SCORE_ENGAGEMENT_RISK,
    idempotencyKey: `score_engagement_risk:${dateKey}`,
    correlationId,
    payload,
  });
  return { jobId, dateKey };
}

/**
 * Nightly engagement risk scoring cron (S9-02).
 */
export function startEngagementRiskCron(
  queue: JobQueue,
  config: EngagementRiskCronConfig,
  hooks?: {
    onTick?: (result: { jobId: string; dateKey: string }) => void;
    onError?: (error: unknown) => void;
  }
): EngagementRiskCronHandle | null {
  if (!config.enabled) return null;

  const task = cron.schedule(
    config.expression,
    () => {
      void (async () => {
        try {
          const result = await enqueueEngagementRiskScoreJob(queue, {
            timeZone: config.timeZone,
          });
          hooks?.onTick?.(result);
        } catch (error) {
          hooks?.onError?.(error);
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
