import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { SmsAdapter } from "@godai/channels";
import { notifyQuizUnlock } from "./quiz-unlock.js";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";

const allowlist: SmsAllowlistPolicy = { nodeEnv: "test", allowlist: [] };

function mockPrisma(overrides: {
  whatsappOptedIn?: boolean;
  deliveredCount?: number;
  passed?: boolean;
}) {
  const created: Array<Record<string, unknown>> = [];
  const prisma = {
    enrolment: {
      findFirst: vi.fn().mockResolvedValue({
        id: "enr-1",
        userId: "user-1",
        courseId: "course-1",
        status: "active",
      }),
    },
    lessonLog: {
      count: vi.fn().mockResolvedValue(overrides.deliveredCount ?? 5),
    },
    quiz: {
      findUnique: vi.fn().mockResolvedValue({ id: "quiz-1" }),
    },
    quizAttempt: {
      findFirst: vi.fn().mockResolvedValue(overrides.passed ? { id: "a1", passed: true } : null),
    },
    user: {
      findUnique: vi.fn().mockResolvedValue({
        id: "user-1",
        msisdn: "+254711000001",
        fullName: "Jane Farmer",
        whatsappOptedIn: overrides.whatsappOptedIn ?? false,
      }),
    },
    course: {
      findUnique: vi.fn().mockResolvedValue({
        id: "course-1",
        title: "Commercial Avocado Farming",
      }),
    },
    notificationOutbox: {
      create: vi.fn().mockImplementation(async ({ data }) => {
        const row = { id: `outbox-${created.length + 1}`, ...data };
        created.push(row);
        return row;
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }) => {
        return created.find((r) => r.id === where.id) ?? null;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }) => {
        const row = created.find((r) => r.id === where.id);
        if (row && data.status) row.status = data.status;
        return row;
      }),
    },
    notificationDlq: { create: vi.fn() },
    auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
  };
  return { prisma: prisma as unknown as PrismaClient, created };
}

describe("notifyQuizUnlock", () => {
  it("skips when fewer than 5 lessons delivered", async () => {
    const { prisma } = mockPrisma({ deliveredCount: 4 });
    const result = await notifyQuizUnlock(prisma, null, allowlist, {
      userId: "user-1",
      courseId: "course-1",
      weekNumber: 1,
    });
    expect(result).toEqual({ status: "skipped", reason: "not_unlocked" });
  });

  it("skips when quiz already passed", async () => {
    const { prisma } = mockPrisma({ passed: true });
    const result = await notifyQuizUnlock(prisma, null, allowlist, {
      userId: "user-1",
      courseId: "course-1",
      weekNumber: 1,
    });
    expect(result).toEqual({ status: "skipped", reason: "already_passed" });
  });

  it("enqueues SMS unlock for non-WA user (TC-06)", async () => {
    const { prisma, created } = mockPrisma({ whatsappOptedIn: false });
    const smsAdapter = {
      send: vi.fn().mockResolvedValue({ providerMessageId: "m1" }),
    } as unknown as SmsAdapter;

    const result = await notifyQuizUnlock(prisma, smsAdapter, allowlist, {
      userId: "user-1",
      courseId: "course-1",
      weekNumber: 1,
    });

    expect(result.status).toBe("sent");
    if (result.status !== "sent") return;
    expect(result.channel).toBe("sms");
    expect(created[0]?.templateId).toBe("gran_quiz_unlock_v1");
    expect(String(created[0]?.body)).toContain("quiz unlocked");
    expect(String(created[0]?.idempotencyKey)).toContain("quiz-unlock:");
  });

  it("enqueues WA unlock for opted-in user", async () => {
    const { prisma, created } = mockPrisma({ whatsappOptedIn: true });
    const result = await notifyQuizUnlock(prisma, null, allowlist, {
      userId: "user-1",
      courseId: "course-1",
      weekNumber: 1,
    });

    expect(result.status).toBe("sent");
    if (result.status !== "sent") return;
    expect(result.channel).toBe("whatsapp");
    expect(String(created[0]?.body)).toContain("gran_quiz_unlock_v1");
  });
});
