import { describe, expect, it } from "vitest";
import {
  createJobQueue,
  enqueueNoopJob,
  JOB_TYPE_NOOP,
  MemoryJobQueue,
  QUEUE_NOTIFICATIONS_BULK,
  QUEUE_SCHEDULER_LESSONS,
  SCHEDULER_QUEUES,
  startNoopLessonWorker,
} from "./index.js";

describe("scheduler queue names", () => {
  it("exports ADR-006 queue names including lessons + bulk", () => {
    expect(QUEUE_SCHEDULER_LESSONS).toBe("scheduler:lessons");
    expect(QUEUE_NOTIFICATIONS_BULK).toBe("notifications:bulk");
    expect(SCHEDULER_QUEUES).toContain(QUEUE_SCHEDULER_LESSONS);
  });
});

describe("MemoryJobQueue", () => {
  it("enqueues and processes a noop job via worker", async () => {
    const queue = new MemoryJobQueue();
    const processed: string[] = [];

    // Wrap noop worker: MemoryJobQueue keeps one handler per queue — use custom + jobType check
    queue.process(QUEUE_SCHEDULER_LESSONS, async (job) => {
      if (job.jobType === JOB_TYPE_NOOP) {
        processed.push(job.jobType);
      }
    });

    await enqueueNoopJob(queue, "test-1");
    expect(queue.pendingCount(QUEUE_SCHEDULER_LESSONS)).toBe(1);

    const n = await queue.drain();
    expect(n).toBe(1);
    expect(processed).toEqual([JOB_TYPE_NOOP]);
    expect(queue.pendingCount()).toBe(0);

    await queue.close();
  });

  it("startNoopLessonWorker registers a handler that accepts noop", async () => {
    const queue = new MemoryJobQueue();
    startNoopLessonWorker(queue);
    await enqueueNoopJob(queue, "boot");
    expect(await queue.drain()).toBe(1);
    await queue.close();
  });

  it("dedupes by idempotencyKey", async () => {
    const queue = new MemoryJobQueue();
    await enqueueNoopJob(queue, "same");
    await enqueueNoopJob(queue, "same");
    expect(queue.pendingCount()).toBe(1);
    await queue.close();
  });
});

describe("createJobQueue", () => {
  it("defaults to memory without redisUrl", () => {
    const queue = createJobQueue();
    expect(queue).toBeInstanceOf(MemoryJobQueue);
  });

  it("uses memory when backend forced", () => {
    const queue = createJobQueue({ backend: "memory", redisUrl: "redis://localhost:6379" });
    expect(queue).toBeInstanceOf(MemoryJobQueue);
  });
});
