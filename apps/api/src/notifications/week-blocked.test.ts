import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { SmsAdapter, WhatsAppSender } from "@godai/channels";
import { notifyWeekBlocked } from "./week-blocked.js";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";

const allowlist: SmsAllowlistPolicy = {
  nodeEnv: "test",
  allowlist: ["+254711000001"],
};

function mockPrisma(overrides: { whatsappOptedIn?: boolean; userMissing?: boolean } = {}) {
  const created: Array<Record<string, unknown>> = [];
  const prisma = {
    user: {
      findUnique: vi.fn().mockResolvedValue(
        overrides.userMissing
          ? null
          : {
              msisdn: "+254711000001",
              fullName: "Jane Farmer",
              whatsappOptedIn: overrides.whatsappOptedIn ?? false,
            }
      ),
    },
    notificationOutbox: {
      create: vi.fn().mockImplementation(async ({ data }) => {
        const row = { id: `outbox-${created.length + 1}`, status: "pending", ...data };
        created.push(row);
        return row;
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }) => {
        if (where.id) return created.find((r) => r.id === where.id) ?? null;
        if (where.idempotencyKey) {
          return created.find((r) => r.idempotencyKey === where.idempotencyKey) ?? null;
        }
        return null;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }) => {
        const row = created.find((r) => r.id === where.id);
        if (!row) return null;
        if (data.status) row.status = data.status;
        if (data.attempts?.increment) {
          row.attempts = Number(row.attempts ?? 0) + data.attempts.increment;
        }
        return row;
      }),
    },
    notificationDlq: { create: vi.fn() },
    auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
  };
  return { prisma: prisma as unknown as PrismaClient, created };
}

const event = {
  userId: "user-1",
  courseId: "course-1",
  weekNumber: 2,
  quizId: "quiz-1",
};

describe("notifyWeekBlocked (S8-07)", () => {
  it("skips when user not found", async () => {
    const { prisma } = mockPrisma({ userMissing: true });
    const result = await notifyWeekBlocked(prisma, null, allowlist, event);
    expect(result).toMatchObject({ status: "skipped", reason: "not_found" });
  });

  it("enqueues and flushes SMS for non-WA user", async () => {
    const { prisma, created } = mockPrisma({ whatsappOptedIn: false });
    const smsAdapter = {
      send: vi.fn().mockResolvedValue({ providerMessageId: "sms-1" }),
    } as unknown as SmsAdapter;

    const result = await notifyWeekBlocked(prisma, smsAdapter, allowlist, event);

    expect(result.status).toBe("sent");
    if (result.status !== "sent") return;
    expect(result.channel).toBe("sms");
    expect(result.message).toContain("Week 2");
    expect(created[0]?.channel).toBe("sms");
    expect(created[0]?.templateId).toBe("gran_quiz_blocked_remedial_v1");
    expect(String(created[0]?.idempotencyKey)).toContain(":sms");
    expect(created[0]?.status).toBe("sent");
    expect(smsAdapter.send).toHaveBeenCalledOnce();
  });

  it("enqueues and flushes WhatsApp for opted-in user", async () => {
    const { prisma, created } = mockPrisma({ whatsappOptedIn: true });
    const whatsappSender = {
      send: vi.fn().mockResolvedValue({ providerMessageId: "wa-1" }),
    } as unknown as WhatsAppSender;

    const result = await notifyWeekBlocked(prisma, null, allowlist, event, {
      whatsappSender,
    });

    expect(result.status).toBe("sent");
    if (result.status !== "sent") return;
    expect(result.channel).toBe("whatsapp");
    expect(created[0]?.channel).toBe("whatsapp");
    expect(String(created[0]?.idempotencyKey)).toContain(":whatsapp");
    expect(created[0]?.status).toBe("sent");
    expect(whatsappSender.send).toHaveBeenCalledOnce();
    expect(whatsappSender.send).toHaveBeenCalledWith(
      expect.objectContaining({
        toMsisdn: "+254711000001",
        text: expect.stringContaining("Week 2"),
      })
    );
  });

  it("falls back to SMS when WhatsApp flush fails", async () => {
    const { prisma, created } = mockPrisma({ whatsappOptedIn: true });
    const smsAdapter = {
      send: vi.fn().mockResolvedValue({ providerMessageId: "sms-fb" }),
    } as unknown as SmsAdapter;

    const result = await notifyWeekBlocked(prisma, smsAdapter, allowlist, event, {
      forceWhatsAppFail: true,
    });

    expect(result.status).toBe("sent");
    if (result.status !== "sent") return;
    expect(result.channel).toBe("whatsapp");
    expect(result.smsFallbackOutboxId).toBeDefined();
    expect(created).toHaveLength(2);
    expect(created[1]?.channel).toBe("sms");
    expect(String(created[1]?.idempotencyKey)).toContain("sms-fallback");
  });
});
