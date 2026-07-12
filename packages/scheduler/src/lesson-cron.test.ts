import { describe, expect, it } from "vitest";
import { MemoryJobQueue } from "./memory-job-queue.js";
import {
  enqueueDailyLessonDispatch,
  enqueueLessonPushJobs,
  formatDateKeyInTimeZone,
} from "./lesson-dispatch.js";
import { parseLessonCronConfig, DEFAULT_LESSON_CRON } from "./lesson-cron.js";
import { startLessonDispatchWorker, startLessonPushWorker } from "./lesson-workers.js";
import {
  JOB_TYPE_DISPATCH_LESSONS,
  JOB_TYPE_PUSH_LESSON_USER,
  QUEUE_NOTIFICATIONS_BULK,
  QUEUE_SCHEDULER_LESSONS,
} from "./queue-names.js";

describe("formatDateKeyInTimeZone", () => {
  it("formats Monday EAT as YYYY-MM-DD", () => {
    // 2026-07-13 08:00 EAT = 05:00 UTC
    expect(formatDateKeyInTimeZone(new Date("2026-07-13T05:00:00.000Z"), "Africa/Nairobi")).toBe(
      "2026-07-13"
    );
  });
});

describe("enqueueDailyLessonDispatch", () => {
  it("skips weekend without enqueue", async () => {
    const queue = new MemoryJobQueue();
    const saturday = new Date("2026-07-11T10:00:00.000Z");
    const result = await enqueueDailyLessonDispatch(queue, {
      now: saturday,
      timeZone: "Africa/Nairobi",
    });
    expect(result.skippedWeekend).toBe(true);
    expect(queue.pendingCount()).toBe(0);
    await queue.close();
  });

  it("enqueues dispatch_lessons on a weekday", async () => {
    const queue = new MemoryJobQueue();
    const monday = new Date("2026-07-13T05:00:00.000Z");
    const result = await enqueueDailyLessonDispatch(queue, {
      now: monday,
      timeZone: "Africa/Nairobi",
    });
    expect(result.skippedWeekend).toBe(false);
    expect(result.dateKey).toBe("2026-07-13");
    expect(queue.pendingCount(QUEUE_SCHEDULER_LESSONS)).toBe(1);
    await queue.close();
  });
});

describe("enqueueLessonPushJobs", () => {
  it("enqueues one bulk job per user", async () => {
    const queue = new MemoryJobQueue();
    const { enqueued } = await enqueueLessonPushJobs(queue, ["u1", "u2"], "2026-07-13");
    expect(enqueued).toBe(2);
    expect(queue.pendingCount(QUEUE_NOTIFICATIONS_BULK)).toBe(2);
    await queue.close();
  });
});

describe("lesson workers", () => {
  it("dispatch worker fans out to push jobs; push worker invokes handler", async () => {
    const queue = new MemoryJobQueue();
    const pushed: string[] = [];

    startLessonDispatchWorker(queue, async () => ["user-a", "user-b"]);
    startLessonPushWorker(queue, async (userId) => {
      pushed.push(userId);
    });

    await enqueueDailyLessonDispatch(queue, {
      now: new Date("2026-07-13T05:00:00.000Z"),
      timeZone: "Africa/Nairobi",
    });

    // Drain scheduler queue (dispatch), then bulk (pushes)
    await queue.drain();
    expect(queue.pendingCount(QUEUE_NOTIFICATIONS_BULK)).toBe(2);
    await queue.drain();
    expect(pushed.sort()).toEqual(["user-a", "user-b"]);
    await queue.close();
  });
});

describe("parseLessonCronConfig", () => {
  it("defaults to disabled Mon–Fri 8AM Nairobi", () => {
    expect(parseLessonCronConfig({})).toEqual({
      enabled: false,
      expression: DEFAULT_LESSON_CRON,
      timeZone: "Africa/Nairobi",
    });
  });

  it("enables when LESSON_CRON_ENABLED=true", () => {
    const cfg = parseLessonCronConfig({
      LESSON_CRON_ENABLED: "true",
      LESSON_CRON: "15 7 * * 1-5",
      LESSON_TZ: "Africa/Nairobi",
    });
    expect(cfg.enabled).toBe(true);
    expect(cfg.expression).toBe("15 7 * * 1-5");
  });
});

describe("job type constants", () => {
  it("exports dispatch and push job types", () => {
    expect(JOB_TYPE_DISPATCH_LESSONS).toBe("dispatch_lessons");
    expect(JOB_TYPE_PUSH_LESSON_USER).toBe("push_lesson_user");
  });
});
