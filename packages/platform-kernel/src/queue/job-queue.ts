/**
 * Provider-agnostic job queue (ADR-006).
 * Phase 1: BullMQ in @godai/scheduler; Phase 2: SQS via QUEUE_BACKEND.
 */

export type JobEnvelope<TPayload = unknown> = {
  jobType: string;
  idempotencyKey: string;
  correlationId: string;
  payload: TPayload;
  attempt?: number;
  maxAttempts?: number;
};

export type EnqueueOptions = {
  /** Delay before the job becomes active (ms). */
  delayMs?: number;
};

export type ProcessOptions = {
  concurrency?: number;
};

export type JobProcessor<TPayload = unknown> = (job: JobEnvelope<TPayload>) => void | Promise<void>;

export type JobWorkerHandle = {
  close(): Promise<void>;
};

export interface JobQueue {
  enqueue<TPayload>(
    queueName: string,
    job: JobEnvelope<TPayload>,
    options?: EnqueueOptions
  ): Promise<{ jobId: string }>;

  process<TPayload>(
    queueName: string,
    handler: JobProcessor<TPayload>,
    options?: ProcessOptions
  ): JobWorkerHandle;

  close(): Promise<void>;
}
