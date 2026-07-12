import { describe, expect, it, vi } from "vitest";
import { MemoryJobQueue } from "./memory-job-queue.js";
import { enqueueLessonReminderJobs, enqueueLessonReminderScan } from "./lesson-reminders.js";
import { startLessonDispatchWorker, startLessonPushWorker } from "./lesson-workers.js";
import {
  JOB_TYPE_REMIND_LESSON_USER,
  JOB_TYPE_SCAN_LESSON_REMINDERS,
  QUEUE_NOTIFICATIONS_BULK,
  QUEUE_SCHEDULER_LESSONS,
} from "./queue-names.js";

describe("enqueueLessonReminderScan", () => {
  it("enqueues scan with clock-injected cutoff (≥3 days)", async () => {
    const queue = new MemoryJobQueue();
    const now = new Date("2026-07-13T05:00:00.000Z");
    const result = await enqueueLessonReminderScan(queue, {
      now,
      timeZone: "Africa/Nairobi",
    });

    expect(result.dateKey).toBe("2026-07-13");
    expect(result.cutoff.toISOString()).toBe("2026-07-10T05:00:00.000Z");
    expect(queue.pendingCount(QUEUE_SCHEDULER_LESSONS)).toBe(1);
    await queue.close();
  });

  it("is idempotent per dateKey", async () => {
    const queue = new MemoryJobQueue();
    const now = new Date("2026-07-13T05:00:00.000Z");
    await enqueueLessonReminderScan(queue, { now, timeZone: "Africa/Nairobi" });
    await enqueueLessonReminderScan(queue, { now, timeZone: "Africa/Nairobi" });
    expect(queue.pendingCount(QUEUE_SCHEDULER_LESSONS)).toBe(1);
    await queue.close();
  });
});

describe("lesson reminder workers", () => {
  it("scan fans out remind jobs; remind worker invokes handler", async () => {
    const queue = new MemoryJobQueue();
    const reminded: string[] = [];

    startLessonDispatchWorker(queue, async () => [], {
      listUnconfirmedLessonLogIds: async (cutoff) => {
        expect(cutoff.toISOString()).toBe("2026-07-10T05:00:00.000Z");
        return ["log-a", "log-b"];
      },
    });
    startLessonPushWorker(
      queue,
      async () => {
        /* unused */
      },
      {
        remindLesson: async (lessonLogId) => {
          reminded.push(lessonLogId);
        },
      }
    );

    await enqueueLessonReminderScan(queue, {
      now: new Date("2026-07-13T05:00:00.000Z"),
      timeZone: "Africa/Nairobi",
    });

    await queue.drain();
    expect(queue.pendingCount(QUEUE_NOTIFICATIONS_BULK)).toBe(2);
    await queue.drain();
    expect(reminded).toEqual(["log-a", "log-b"]);
    await queue.close();
  });

  it("enqueueLessonReminderJobs uses remind_lesson_user type", async () => {
    const queue = new MemoryJobQueue();
    const { enqueued } = await enqueueLessonReminderJobs(queue, ["log-1"], "2026-07-13");
    expect(enqueued).toBe(1);
    expect(queue.pendingCount(QUEUE_NOTIFICATIONS_BULK)).toBe(1);
    await queue.close();
  });
});

describe("job type constants", () => {
  it("exposes scan and remind job types", () => {
    expect(JOB_TYPE_SCAN_LESSON_REMINDERS).toBe("scan_lesson_reminders");
    expect(JOB_TYPE_REMIND_LESSON_USER).toBe("remind_lesson_user");
  });
});

describe("listUnconfirmed filter contract (unit via mock list)", () => {
  it("does not enqueue when scan returns empty (paused/confirmed filtered upstream)", async () => {
    const queue = new MemoryJobQueue();
    const list = vi.fn(async () => [] as string[]);
    startLessonDispatchWorker(queue, async () => [], {
      listUnconfirmedLessonLogIds: list,
    });
    await enqueueLessonReminderScan(queue, {
      now: new Date("2026-07-13T05:00:00.000Z"),
      timeZone: "Africa/Nairobi",
    });
    await queue.drain();
    expect(list).toHaveBeenCalledOnce();
    expect(queue.pendingCount(QUEUE_NOTIFICATIONS_BULK)).toBe(0);
    await queue.close();
  });
});
