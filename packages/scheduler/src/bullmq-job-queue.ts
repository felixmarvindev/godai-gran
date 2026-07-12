import { Queue, Worker, type ConnectionOptions } from "bullmq";
import type {
  EnqueueOptions,
  JobEnvelope,
  JobProcessor,
  JobQueue,
  JobWorkerHandle,
  ProcessOptions,
} from "@godai/platform-kernel";

export type BullmqJobQueueOptions = {
  connection: ConnectionOptions;
  /** Prefix for BullMQ keys (default gran). */
  prefix?: string;
};

/**
 * BullMQ-backed JobQueue (ADR-006 Phase 1).
 * Domain code should depend on JobQueue, not BullMQ types.
 */
export class BullmqJobQueue implements JobQueue {
  private readonly connection: ConnectionOptions;
  private readonly prefix: string;
  private readonly queues = new Map<string, Queue>();
  private readonly workers: Worker[] = [];
  private closed = false;

  constructor(options: BullmqJobQueueOptions) {
    this.connection = options.connection;
    this.prefix = options.prefix ?? "gran";
  }

  async enqueue<TPayload>(
    queueName: string,
    job: JobEnvelope<TPayload>,
    options?: EnqueueOptions
  ): Promise<{ jobId: string }> {
    this.assertOpen();
    const queue = this.getQueue(queueName);
    const jobId = job.idempotencyKey;
    await queue.add(
      job.jobType,
      {
        jobType: job.jobType,
        idempotencyKey: job.idempotencyKey,
        correlationId: job.correlationId,
        payload: job.payload,
        attempt: job.attempt ?? 1,
        maxAttempts: job.maxAttempts ?? 5,
      } satisfies JobEnvelope<TPayload>,
      {
        jobId,
        delay: options?.delayMs,
        removeOnComplete: 1000,
        removeOnFail: 5000,
        attempts: job.maxAttempts ?? 5,
      }
    );
    return { jobId };
  }

  process<TPayload>(
    queueName: string,
    handler: JobProcessor<TPayload>,
    options?: ProcessOptions
  ): JobWorkerHandle {
    this.assertOpen();
    const worker = new Worker(
      queueName,
      async (bullJob) => {
        const data = bullJob.data as JobEnvelope<TPayload>;
        await handler({
          ...data,
          attempt: bullJob.attemptsMade + 1,
        });
      },
      {
        connection: this.connection,
        prefix: this.prefix,
        concurrency: options?.concurrency ?? 1,
      }
    );
    this.workers.push(worker);
    return {
      close: async () => {
        await worker.close();
        const idx = this.workers.indexOf(worker);
        if (idx >= 0) this.workers.splice(idx, 1);
      },
    };
  }

  async close(): Promise<void> {
    this.closed = true;
    await Promise.all(this.workers.map((w) => w.close()));
    this.workers.length = 0;
    await Promise.all([...this.queues.values()].map((q) => q.close()));
    this.queues.clear();
  }

  private getQueue(queueName: string): Queue {
    let queue = this.queues.get(queueName);
    if (!queue) {
      queue = new Queue(queueName, {
        connection: this.connection,
        prefix: this.prefix,
      });
      this.queues.set(queueName, queue);
    }
    return queue;
  }

  private assertOpen(): void {
    if (this.closed) {
      throw new Error("BullmqJobQueue is closed");
    }
  }
}

export function redisConnectionFromUrl(redisUrl: string): ConnectionOptions {
  const url = new URL(redisUrl);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
    maxRetriesPerRequest: null,
  };
}
