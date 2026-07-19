import type { JobQueue } from "@godai/platform-kernel";
import { REENGAGEMENT_INACTIVE_DAYS, LESSON_SCHEDULE_TZ, reengagementCutoff } from "@godai/gran";
import {
  JOB_TYPE_REENGAGE_USER,
  JOB_TYPE_SCAN_REENGAGEMENT,
  QUEUE_NOTIFICATIONS_BULK,
  QUEUE_SCHEDULER_LESSONS,
} from "./queue-names.js";
import { formatDateKeyInTimeZone } from "./lesson-dispatch.js";

export type ScanReengagementPayload = {
  dateKey: string;
  timeZone: string;
  cutoffIso: string;
};

export type ReengageUserPayload = {
  userId: string;
  enrolmentId: string;
  dateKey: string;
  episodeKey: string;
};

export type ReengagementJobTarget = {
  userId: string;
  enrolmentId: string;
  episodeKey: string;
};

export async function enqueueReengagementScan(
  queue: JobQueue,
  options: {
    now?: Date;
    timeZone?: string;
    correlationId?: string;
    inactiveDays?: number;
  } = {}
): Promise<{ jobId: string; dateKey: string; cutoff: Date }> {
  const timeZone = options.timeZone ?? LESSON_SCHEDULE_TZ;
  const now = options.now ?? new Date();
  const dateKey = formatDateKeyInTimeZone(now, timeZone);
  const cutoff = reengagementCutoff(now, options.inactiveDays ?? REENGAGEMENT_INACTIVE_DAYS);
  const correlationId = options.correlationId ?? `reengagement-scan:${dateKey}`;

  const result = await queue.enqueue(QUEUE_SCHEDULER_LESSONS, {
    jobType: JOB_TYPE_SCAN_REENGAGEMENT,
    idempotencyKey: `scan_reengagement:${dateKey}`,
    correlationId,
    payload: {
      dateKey,
      timeZone,
      cutoffIso: cutoff.toISOString(),
    } satisfies ScanReengagementPayload,
    maxAttempts: 3,
  });
  return { jobId: result.jobId, dateKey, cutoff };
}

export async function enqueueReengagementJobs(
  queue: JobQueue,
  targets: ReengagementJobTarget[],
  dateKey: string,
  correlationId?: string
): Promise<{ enqueued: number }> {
  let enqueued = 0;
  for (const target of targets) {
    await queue.enqueue(QUEUE_NOTIFICATIONS_BULK, {
      jobType: JOB_TYPE_REENGAGE_USER,
      idempotencyKey: `reengage:${dateKey}:${target.enrolmentId}:${target.episodeKey}`,
      correlationId:
        correlationId ?? `reengage:${dateKey}:${target.enrolmentId}:${target.episodeKey}`,
      payload: {
        userId: target.userId,
        enrolmentId: target.enrolmentId,
        dateKey,
        episodeKey: target.episodeKey,
      } satisfies ReengageUserPayload,
      maxAttempts: 3,
    });
    enqueued += 1;
  }
  return { enqueued };
}
