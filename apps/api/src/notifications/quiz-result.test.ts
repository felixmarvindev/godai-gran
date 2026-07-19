import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { SmsAdapter } from "@godai/channels";
import { notifyQuizResult } from "./quiz-result.js";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";

const allowlist: SmsAllowlistPolicy = { nodeEnv: "test", allowlist: [] };

function mockPrisma(whatsappOptedIn: boolean) {
  const created: Array<Record<string, unknown>> = [];
  const prisma = {
    user: {
      findUnique: vi.fn().mockResolvedValue({
        id: "user-1",
        msisdn: "+254711000001",
        fullName: "Jane Farmer",
        whatsappOptedIn,
      }),
    },
    notificationOutbox: {
      create: vi.fn().mockImplementation(async ({ data }) => {
        const row = { id: `outbox-${created.length + 1}`, ...data, status: "pending" };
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

describe("notifyQuizResult", () => {
  it("sends pass template via SMS", async () => {
    const { prisma, created } = mockPrisma(false);
    const smsAdapter = {
      send: vi.fn().mockResolvedValue({ providerMessageId: "m1" }),
    } as unknown as SmsAdapter;

    const result = await notifyQuizResult(prisma, smsAdapter, allowlist, {
      userId: "user-1",
      quizId: "quiz-1",
      weekNumber: 1,
      score: 4,
      passed: true,
      attemptNumber: 1,
      attemptsRemaining: 1,
    });

    expect(result.status).toBe("sent");
    if (result.status !== "sent") return;
    expect(result.templateId).toBe("gran_quiz_result_pass_v1");
    expect(String(created[0]?.body)).toContain("passed Week 1");
  });

  it("sends fail template via WA with retakes remaining", async () => {
    const { prisma, created } = mockPrisma(true);

    const result = await notifyQuizResult(prisma, null, allowlist, {
      userId: "user-1",
      quizId: "quiz-1",
      weekNumber: 1,
      score: 2,
      passed: false,
      attemptNumber: 1,
      attemptsRemaining: 1,
    });

    expect(result.status).toBe("sent");
    if (result.status !== "sent") return;
    expect(result.templateId).toBe("gran_quiz_result_fail_v1");
    expect(String(created[0]?.body)).toContain("gran_quiz_result_fail_v1");
    expect(String(created[0]?.body)).toContain("1 retake left");
  });
});
