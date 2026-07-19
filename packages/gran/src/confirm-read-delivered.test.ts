import { describe, expect, it, vi } from "vitest";
import { InboundKeywordHandler, type LessonLogPort } from "./inbound-keyword-handler.js";
import { cancelPendingLessonReminder } from "./lesson-reminder-hooks.js";

type MemLog = {
  id: string;
  userId: string;
  deliveredAt: Date | null;
  readConfirmedAt: Date | null;
};

/** In-memory port mirroring LessonLogRepository.confirmLatestDeliveredRead (S4-09). */
function createMemoryLessonLogPort(logs: MemLog[]): LessonLogPort & { logs: MemLog[] } {
  return {
    logs,
    async confirmLatestDeliveredRead(userId: string) {
      const delivered = logs
        .filter((l) => l.userId === userId && l.deliveredAt !== null)
        .sort((a, b) => b.deliveredAt!.getTime() - a.deliveredAt!.getTime());
      const log = delivered[0];
      if (!log) return null;
      if (!log.readConfirmedAt) {
        log.readConfirmedAt = new Date();
      }
      return { lessonLogId: log.id, lessonId: log.id };
    },
  };
}

describe("confirm-read with delivered lesson_logs (S4-09 / TC-04)", () => {
  it("sets readConfirmedAt on the latest delivered log when learner replies 1", async () => {
    const logs: MemLog[] = [
      {
        id: "pending",
        userId: "user-1",
        deliveredAt: null,
        readConfirmedAt: null,
      },
      {
        id: "delivered-old",
        userId: "user-1",
        deliveredAt: new Date("2026-07-01T08:00:00Z"),
        readConfirmedAt: null,
      },
      {
        id: "delivered-latest",
        userId: "user-1",
        deliveredAt: new Date("2026-07-10T08:00:00Z"),
        readConfirmedAt: null,
      },
    ];
    const lessonLogs = createMemoryLessonLogPort(logs);
    const onReadConfirmed = vi.fn(async (event) => {
      await cancelPendingLessonReminder(event);
    });
    const handler = new InboundKeywordHandler(
      { findByMsisdn: async () => ({ id: "user-1" }) },
      lessonLogs,
      { pauseActive: async () => false, resumePaused: async () => false },
      onReadConfirmed
    );

    const result = await handler.handle({ msisdn: "+254712345678", text: "1" });

    expect(result).toMatchObject({
      action: "confirm_read",
      handled: true,
      lessonLogId: "delivered-latest",
    });
    expect(logs.find((l) => l.id === "delivered-latest")?.readConfirmedAt).toBeInstanceOf(Date);
    expect(logs.find((l) => l.id === "delivered-old")?.readConfirmedAt).toBeNull();
    expect(logs.find((l) => l.id === "pending")?.readConfirmedAt).toBeNull();
    expect(onReadConfirmed).toHaveBeenCalledWith({
      userId: "user-1",
      lessonLogId: "delivered-latest",
      lessonId: "delivered-latest",
    });
  });

  it("is idempotent and still invokes reminder cancel hook", async () => {
    const confirmedAt = new Date("2026-07-11T09:00:00Z");
    const logs: MemLog[] = [
      {
        id: "log-1",
        userId: "user-1",
        deliveredAt: new Date("2026-07-10T08:00:00Z"),
        readConfirmedAt: confirmedAt,
      },
    ];
    const onReadConfirmed = vi.fn();
    const handler = new InboundKeywordHandler(
      { findByMsisdn: async () => ({ id: "user-1" }) },
      createMemoryLessonLogPort(logs),
      { pauseActive: async () => false, resumePaused: async () => false },
      onReadConfirmed
    );

    const result = await handler.handle({ msisdn: "+254712345678", text: "READ" });

    expect(result.handled).toBe(true);
    expect(result.lessonLogId).toBe("log-1");
    expect(logs[0]?.readConfirmedAt).toEqual(confirmedAt);
    expect(onReadConfirmed).toHaveBeenCalledOnce();
  });

  it("does not confirm when no delivered log exists", async () => {
    const logs: MemLog[] = [
      { id: "pending", userId: "user-1", deliveredAt: null, readConfirmedAt: null },
    ];
    const onReadConfirmed = vi.fn();
    const handler = new InboundKeywordHandler(
      { findByMsisdn: async () => ({ id: "user-1" }) },
      createMemoryLessonLogPort(logs),
      { pauseActive: async () => false, resumePaused: async () => false },
      onReadConfirmed
    );

    const result = await handler.handle({ msisdn: "+254712345678", text: "1" });

    expect(result.handled).toBe(false);
    expect(onReadConfirmed).not.toHaveBeenCalled();
  });
});
