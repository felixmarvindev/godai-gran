import type { JobQueue } from "@godai/platform-kernel";
import { BullmqJobQueue, redisConnectionFromUrl } from "./bullmq-job-queue.js";
import { MemoryJobQueue } from "./memory-job-queue.js";

export type CreateJobQueueOptions = {
  /** redis | memory — default redis when redisUrl set, else memory */
  backend?: "redis" | "memory";
  redisUrl?: string;
  prefix?: string;
};

/**
 * Factory for JobQueue. Tests use `backend: "memory"`.
 * Production/staging: Redis URL → BullMQ.
 */
export function createJobQueue(options: CreateJobQueueOptions = {}): JobQueue {
  const backend = options.backend ?? (options.redisUrl ? "redis" : "memory");

  if (backend === "memory") {
    return new MemoryJobQueue();
  }

  if (!options.redisUrl) {
    throw new Error("createJobQueue: redisUrl is required when backend is redis");
  }

  return new BullmqJobQueue({
    connection: redisConnectionFromUrl(options.redisUrl),
    prefix: options.prefix,
  });
}
