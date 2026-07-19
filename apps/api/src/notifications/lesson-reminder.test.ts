import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { remindLessonToUser } from "./lesson-reminder.js";

describe("remindLessonToUser (S4-10)", () => {
  const allowlistPolicy = { nodeEnv: "test" as const, allowlist: [] as string[] };

  it("skips when already confirmed", async () => {
    const prisma = {
      lessonLog: {
        findUnique: vi.fn().mockResolvedValue({
          id: "log-1",
          userId: "user-1",
          lessonId: "lesson-1",
          deliveredAt: new Date("2026-07-01"),
          readConfirmedAt: new Date("2026-07-02"),
        }),
      },
    };

    const result = await remindLessonToUser(
      prisma as unknown as PrismaClient,
      null,
      allowlistPolicy,
      "log-1"
    );
    expect(result).toEqual({ status: "skipped", reason: "already_confirmed" });
  });

  it("skips when enrolment paused (no active enrolment)", async () => {
    const prisma = {
      lessonLog: {
        findUnique: vi.fn().mockResolvedValue({
          id: "log-1",
          userId: "user-1",
          lessonId: "lesson-1",
          deliveredAt: new Date("2026-07-01"),
          readConfirmedAt: null,
        }),
      },
      enrolment: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };

    const result = await remindLessonToUser(
      prisma as unknown as PrismaClient,
      null,
      allowlistPolicy,
      "log-1"
    );
    expect(result).toEqual({ status: "skipped", reason: "paused" });
  });

  it("enqueues SMS reminder for non-WA user (once via idempotency)", async () => {
    const outboxRow = {
      id: "outbox-1",
      msisdn: "+254700000001",
      channel: "sms",
      body: "reminder",
      templateId: "gran_lesson_reminder_v1",
      status: "pending",
      attempts: 0,
    };
    const create = vi.fn().mockResolvedValue(outboxRow);
    const findUnique = vi.fn().mockResolvedValue(outboxRow);
    const update = vi.fn().mockResolvedValue({ ...outboxRow, status: "sent" });
    const prisma = {
      lessonLog: {
        findUnique: vi.fn().mockResolvedValue({
          id: "log-1",
          userId: "user-1",
          lessonId: "lesson-1",
          deliveredAt: new Date("2026-07-01"),
          readConfirmedAt: null,
        }),
      },
      enrolment: {
        findFirst: vi.fn().mockResolvedValue({ id: "enr-1", status: "active" }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "user-1",
          msisdn: "+254700000001",
          fullName: "Jane Muranga",
          whatsappOptedIn: false,
        }),
      },
      lesson: {
        findUnique: vi.fn().mockResolvedValue({
          id: "lesson-1",
          weekNumber: 1,
          dayOfWeek: 1,
          title: "Intro",
        }),
      },
      notificationOutbox: {
        create,
        update,
        findUnique,
      },
      notificationDlq: { create: vi.fn() },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
    };

    const result = await remindLessonToUser(
      prisma as unknown as PrismaClient,
      null,
      allowlistPolicy,
      "log-1"
    );

    expect(result.status).toBe("sent");
    if (result.status === "sent") {
      expect(result.channel).toBe("sms");
      expect(result.outboxId).toBe("outbox-1");
    }
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          templateId: "gran_lesson_reminder_v1",
          idempotencyKey: "reminder:user-1:lesson-1:sms",
        }),
      })
    );
  });
});
