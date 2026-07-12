import type {
  EnqueueOptions,
  JobEnvelope,
  JobProcessor,
  JobQueue,
  JobWorkerHandle,
  ProcessOptions,
} from "@godai/platform-kernel";

type StoredJob = {
  jobId: string;
  queueName: string;
  envelope: JobEnvelope;
  availableAt: number;
};

/**
 * In-process queue for unit tests (no Redis).
 * `process` registers a handler; call `drain()` to run pending jobs.
 */
export class MemoryJobQueue implements JobQueue {
  private readonly jobs: StoredJob[] = [];
  private readonly handlers = new Map<string, JobProcessor>();
  private closed = false;
  private seq = 0;

  async enqueue<TPayload>(
    queueName: string,
    job: JobEnvelope<TPayload>,
    options?: EnqueueOptions
  ): Promise<{ jobId: string }> {
    this.assertOpen();
    const jobId = job.idempotencyKey || `mem-${++this.seq}`;
    const existing = this.jobs.find((j) => j.jobId === jobId && j.queueName === queueName);
    if (existing) {
      return { jobId };
    }
    this.jobs.push({
      jobId,
      queueName,
      envelope: { ...job, attempt: job.attempt ?? 1 },
      availableAt: Date.now() + (options?.delayMs ?? 0),
    });
    return { jobId };
  }

  process<TPayload>(
    queueName: string,
    handler: JobProcessor<TPayload>,
    options?: ProcessOptions
  ): JobWorkerHandle {
    this.assertOpen();
    void options;
    this.handlers.set(queueName, handler as JobProcessor);
    return {
      close: async () => {
        this.handlers.delete(queueName);
      },
    };
  }

  /** Run all due jobs for queues that have handlers (test helper). */
  async drain(now: number = Date.now()): Promise<number> {
    this.assertOpen();
    let processed = 0;
    const due = this.jobs.filter((j) => j.availableAt <= now);
    for (const job of due) {
      const handler = this.handlers.get(job.queueName);
      if (!handler) continue;
      await handler(job.envelope);
      const idx = this.jobs.indexOf(job);
      if (idx >= 0) this.jobs.splice(idx, 1);
      processed += 1;
    }
    return processed;
  }

  pendingCount(queueName?: string): number {
    if (!queueName) return this.jobs.length;
    return this.jobs.filter((j) => j.queueName === queueName).length;
  }

  async close(): Promise<void> {
    this.closed = true;
    this.handlers.clear();
    this.jobs.length = 0;
  }

  private assertOpen(): void {
    if (this.closed) {
      throw new Error("MemoryJobQueue is closed");
    }
  }
}
