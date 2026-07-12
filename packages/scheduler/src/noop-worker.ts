import type { JobQueue, JobWorkerHandle } from "@godai/platform-kernel";
import { JOB_TYPE_NOOP, QUEUE_SCHEDULER_LESSONS } from "./queue-names.js";

/**
 * Registers a no-op processor on `scheduler:lessons` so workers can boot/smoke-test.
 */
export function startNoopLessonWorker(queue: JobQueue): JobWorkerHandle {
  return queue.process(QUEUE_SCHEDULER_LESSONS, async (job) => {
    if (job.jobType !== JOB_TYPE_NOOP) {
      return;
    }
    // intentional no-op — proves worker wiring
  });
}

export async function enqueueNoopJob(
  queue: JobQueue,
  correlationId: string = "noop"
): Promise<{ jobId: string }> {
  return queue.enqueue(QUEUE_SCHEDULER_LESSONS, {
    jobType: JOB_TYPE_NOOP,
    idempotencyKey: `noop:${correlationId}`,
    correlationId,
    payload: {},
    maxAttempts: 1,
  });
}
