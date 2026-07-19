import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { SmsAdapter } from "@godai/channels";
import { remindQuizToUser } from "./quiz-reminder.js";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";

const allowlist: SmsAllowlistPolicy = { nodeEnv: "test", allowlist: ["+254711000001"] };

const quizRow = {
  id: "quiz-1",
  courseId: "course-1",
  weekNumber: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function mockPrisma(overrides: {
  whatsappOptedIn?: boolean;
  deliveredCount?: number;
  attemptCount?: number;
  passed?: boolean;
  enrolmentStatus?: "active" | "paused";
}) {
  const outboxRow = {
    id: "outbox-1",
    msisdn: "+254711000001",
    channel: "sms",
    body: "reminder",
    templateId: "gran_quiz_reminder_v1",
    status: "pending",
    attempts: 0,
    idempotencyKey: "quiz-reminder:user-1:course-1:w1:sms",
  };
  const create = vi.fn().mockResolvedValue(outboxRow);
  const findUniqueOutbox = vi.fn().mockResolvedValue(outboxRow);
  const update = vi.fn().mockResolvedValue({ ...outboxRow, status: "sent" });

  const prisma = {
    enrolment: {
      findFirst: vi.fn().mockResolvedValue(
        overrides.enrolmentStatus === "paused"
          ? null
          : {
              id: "enr-1",
              userId: "user-1",
              courseId: "course-1",
              status: "active",
              currentWeek: 1,
              currentLesson: 6,
              createdAt: new Date(),
              updatedAt: new Date(),
            }
      ),
    },
    lessonLog: {
      count: vi.fn().mockResolvedValue(overrides.deliveredCount ?? 5),
    },
    quiz: {
      findUnique: vi.fn().mockResolvedValue(quizRow),
    },
    quizAttempt: {
      count: vi.fn().mockResolvedValue(overrides.attemptCount ?? 0),
      findMany: vi.fn().mockResolvedValue(
        overrides.passed
          ? [
              {
                id: "a1",
                userId: "user-1",
                quizId: "quiz-1",
                score: 5,
                passed: true,
                attemptNumber: 1,
                channel: "ussd",
                attemptedAt: new Date(),
              },
            ]
          : []
      ),
    },
    user: {
      findUnique: vi.fn().mockResolvedValue({
        id: "user-1",
        msisdn: "+254711000001",
        fullName: "Jane Farmer",
        whatsappOptedIn: overrides.whatsappOptedIn ?? false,
      }),
    },
    notificationOutbox: {
      create,
      update,
      findUnique: findUniqueOutbox,
    },
    notificationDlq: { create: vi.fn() },
    auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
  } as unknown as PrismaClient;

  return { prisma, create };
}

describe("remindQuizToUser (S5-09)", () => {
  it("skips paused enrolment", async () => {
    const { prisma } = mockPrisma({ enrolmentStatus: "paused" });
    const result = await remindQuizToUser(prisma, null, allowlist, {
      userId: "user-1",
      courseId: "course-1",
      weekNumber: 1,
    });
    expect(result).toEqual({ status: "skipped", reason: "paused" });
  });

  it("skips when not unlocked", async () => {
    const { prisma } = mockPrisma({ deliveredCount: 3 });
    const result = await remindQuizToUser(prisma, null, allowlist, {
      userId: "user-1",
      courseId: "course-1",
      weekNumber: 1,
    });
    expect(result).toEqual({ status: "skipped", reason: "not_unlocked" });
  });

  it("skips when already passed", async () => {
    const { prisma } = mockPrisma({ passed: true });
    const result = await remindQuizToUser(prisma, null, allowlist, {
      userId: "user-1",
      courseId: "course-1",
      weekNumber: 1,
    });
    expect(result).toEqual({ status: "skipped", reason: "already_passed" });
  });

  it("skips when max attempts reached", async () => {
    const { prisma } = mockPrisma({ attemptCount: 2 });
    const result = await remindQuizToUser(prisma, null, allowlist, {
      userId: "user-1",
      courseId: "course-1",
      weekNumber: 1,
    });
    expect(result.status).toBe("skipped");
    if (result.status !== "skipped") return;
    expect(["max_attempts", "blocked"]).toContain(result.reason);
  });

  it("enqueues SMS reminder for non-WA user", async () => {
    const { prisma, create } = mockPrisma({ whatsappOptedIn: false });
    const smsAdapter = {
      send: vi.fn().mockResolvedValue({ providerMessageId: "m1" }),
    } as unknown as SmsAdapter;

    const result = await remindQuizToUser(prisma, smsAdapter, allowlist, {
      userId: "user-1",
      courseId: "course-1",
      weekNumber: 1,
    });

    expect(result.status).toBe("sent");
    if (result.status !== "sent") return;
    expect(result.channel).toBe("sms");
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          templateId: "gran_quiz_reminder_v1",
          idempotencyKey: "quiz-reminder:user-1:course-1:w1:sms",
        }),
      })
    );
  });
});
