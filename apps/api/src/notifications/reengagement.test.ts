import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { reengageLearner } from "./reengagement.js";
import type { ReengagementTarget } from "@godai/gran";

const target: ReengagementTarget = {
  userId: "user-1",
  enrolmentId: "enrol-1",
  courseId: "course-1",
  courseName: "Commercial Avocado Farming",
  weekNumber: 2,
  currentLesson: 8,
  lessonsRemaining: 43,
  lastActivityAt: new Date("2026-07-01T00:00:00.000Z"),
  episodeKey: "2026-07-01",
  msisdn: "+254711000001",
  fullName: "Jane Farmer",
  whatsappOptedIn: false,
};

describe("reengageLearner (S9-03)", () => {
  it("skips paused enrolments", async () => {
    const prisma = {
      enrolment: { findUnique: vi.fn().mockResolvedValue({ status: "paused" }) },
      user: { findUnique: vi.fn() },
    } as unknown as PrismaClient;

    const result = await reengageLearner(prisma, null, { nodeEnv: "test", allowlist: [] }, target);
    expect(result).toEqual({
      status: "skipped",
      reason: "paused_or_inactive_user",
      userId: "user-1",
    });
  });

  it("sends SMS with episode idempotency key", async () => {
    const created: Array<Record<string, unknown>> = [];
    const prisma = {
      enrolment: { findUnique: vi.fn().mockResolvedValue({ status: "active" }) },
      user: {
        findUnique: vi.fn().mockResolvedValue({
          status: "active",
          whatsappOptedIn: false,
          msisdn: "+254711000001",
          fullName: "Jane Farmer",
        }),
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
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "a1" }) },
    } as unknown as PrismaClient;

    const smsAdapter = {
      send: vi.fn().mockResolvedValue({ providerMessageId: "m1" }),
    };

    const result = await reengageLearner(
      prisma,
      smsAdapter as never,
      { nodeEnv: "test", allowlist: ["+254711000001"] },
      target
    );

    expect(result.status).toBe("sent");
    if (result.status === "sent") {
      expect(result.channel).toBe("sms");
      expect(result.episodeKey).toBe("2026-07-01");
    }
    expect(String(created[0]?.idempotencyKey)).toBe("reengagement:user-1:enrol-1:2026-07-01:sms");
    expect(String(created[0]?.templateId)).toBe("gran_reengagement_v1");
    expect(smsAdapter.send).toHaveBeenCalledOnce();
  });
});
