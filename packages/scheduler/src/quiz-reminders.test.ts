import { describe, expect, it, vi } from "vitest";
import { MemoryJobQueue } from "./memory-job-queue.js";
import { enqueueQuizReminderJobs, enqueueQuizReminderScan } from "./quiz-reminders.js";
import { startLessonDispatchWorker, startLessonPushWorker } from "./lesson-workers.js";
import {
  JOB_TYPE_REMIND_QUIZ_USER,
  JOB_TYPE_SCAN_QUIZ_REMINDERS,
  QUEUE_NOTIFICATIONS_BULK,
  QUEUE_SCHEDULER_LESSONS,
} from "./queue-names.js";

describe("enqueueQuizReminderScan", () => {
  it("enqueues scan with 3-day cutoff", async () => {
    const queue = new MemoryJobQueue();
    const now = new Date("2026-07-13T05:00:00.000Z");
    const result = await enqueueQuizReminderScan(queue, {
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
    await enqueueQuizReminderScan(queue, { now, timeZone: "Africa/Nairobi" });
    await enqueueQuizReminderScan(queue, { now, timeZone: "Africa/Nairobi" });
    expect(queue.pendingCount(QUEUE_SCHEDULER_LESSONS)).toBe(1);
    await queue.close();
  });
});

describe("quiz reminder workers", () => {
  it("scan fans out remind jobs; remind worker invokes handler", async () => {
    const queue = new MemoryJobQueue();
    const reminded: string[] = [];

    startLessonDispatchWorker(queue, async () => [], {
      listEligibleQuizReminders: async (cutoff) => {
        expect(cutoff.toISOString()).toBe("2026-07-10T05:00:00.000Z");
        return [
          { userId: "u1", courseId: "c1", weekNumber: 1 },
          { userId: "u2", courseId: "c1", weekNumber: 2 },
        ];
      },
    });
    startLessonPushWorker(
      queue,
      async () => {
        /* unused */
      },
      {
        remindQuiz: async (userId, courseId, weekNumber) => {
          reminded.push(`${userId}:${courseId}:w${weekNumber}`);
        },
      }
    );

    await enqueueQuizReminderScan(queue, {
      now: new Date("2026-07-13T05:00:00.000Z"),
      timeZone: "Africa/Nairobi",
    });

    await queue.drain();
    expect(queue.pendingCount(QUEUE_NOTIFICATIONS_BULK)).toBe(2);
    await queue.drain();
    expect(reminded).toEqual(["u1:c1:w1", "u2:c1:w2"]);
    await queue.close();
  });

  it("enqueueQuizReminderJobs uses remind_quiz_user type", async () => {
    const queue = new MemoryJobQueue();
    const { enqueued } = await enqueueQuizReminderJobs(
      queue,
      [{ userId: "u1", courseId: "c1", weekNumber: 1 }],
      "2026-07-13"
    );
    expect(enqueued).toBe(1);
    expect(queue.pendingCount(QUEUE_NOTIFICATIONS_BULK)).toBe(1);
    await queue.close();
  });
});

describe("quiz reminder job types", () => {
  it("exposes scan and remind constants", () => {
    expect(JOB_TYPE_SCAN_QUIZ_REMINDERS).toBe("scan_quiz_reminders");
    expect(JOB_TYPE_REMIND_QUIZ_USER).toBe("remind_quiz_user");
  });

  it("does not enqueue when scan returns empty", async () => {
    const queue = new MemoryJobQueue();
    const list = vi.fn(
      async () => [] as Array<{ userId: string; courseId: string; weekNumber: number }>
    );
    startLessonDispatchWorker(queue, async () => [], {
      listEligibleQuizReminders: list,
    });
    await enqueueQuizReminderScan(queue, {
      now: new Date("2026-07-13T05:00:00.000Z"),
      timeZone: "Africa/Nairobi",
    });
    await queue.drain();
    expect(list).toHaveBeenCalledOnce();
    expect(queue.pendingCount(QUEUE_NOTIFICATIONS_BULK)).toBe(0);
    await queue.close();
  });
});
