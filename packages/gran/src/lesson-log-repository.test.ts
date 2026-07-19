import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { LessonLogRepository } from "./lesson-log-repository.js";

const now = new Date("2026-07-12T08:00:00.000Z");

const logRow = {
  id: "log-1",
  userId: "user-1",
  lessonId: "lesson-1",
  channel: "whatsapp" as const,
  providerId: null,
  deliveredAt: now,
  readConfirmedAt: null,
  createdAt: now,
};

describe("LessonLogRepository", () => {
  it("createDeliveryLog inserts a pending or delivered row", async () => {
    const prisma = {
      lessonLog: {
        create: vi.fn().mockResolvedValue(logRow),
      },
    };
    const repo = new LessonLogRepository(prisma as unknown as PrismaClient);

    const result = await repo.createDeliveryLog({
      userId: "user-1",
      lessonId: "lesson-1",
      channel: "whatsapp",
      deliveredAt: now,
    });

    expect(prisma.lessonLog.create).toHaveBeenCalledWith({
      data: {
        userId: "user-1",
        lessonId: "lesson-1",
        channel: "whatsapp",
        providerId: null,
        deliveredAt: now,
      },
    });
    expect(result.id).toBe("log-1");
  });

  it("createDeliveryLog returns existing row on unique conflict", async () => {
    const prisma = {
      lessonLog: {
        create: vi.fn().mockRejectedValue({ code: "P2002" }),
        findUnique: vi.fn().mockResolvedValue(logRow),
      },
    };
    const repo = new LessonLogRepository(prisma as unknown as PrismaClient);

    const result = await repo.createDeliveryLog({
      userId: "user-1",
      lessonId: "lesson-1",
      channel: "whatsapp",
    });

    expect(result.id).toBe("log-1");
    expect(prisma.lessonLog.findUnique).toHaveBeenCalledWith({
      where: {
        userId_lessonId_channel: {
          userId: "user-1",
          lessonId: "lesson-1",
          channel: "whatsapp",
        },
      },
    });
  });

  it("markDelivered sets deliveredAt", async () => {
    const deliveredAt = new Date("2026-07-12T08:00:05.000Z");
    const prisma = {
      lessonLog: {
        update: vi.fn().mockResolvedValue({ ...logRow, deliveredAt }),
      },
    };
    const repo = new LessonLogRepository(prisma as unknown as PrismaClient);

    const result = await repo.markDelivered("log-1", deliveredAt);

    expect(prisma.lessonLog.update).toHaveBeenCalledWith({
      where: { id: "log-1" },
      data: { deliveredAt },
    });
    expect(result.deliveredAt).toEqual(deliveredAt);
  });

  it("findLatestDelivered orders by deliveredAt desc", async () => {
    const prisma = {
      lessonLog: {
        findFirst: vi.fn().mockResolvedValue(logRow),
      },
    };
    const repo = new LessonLogRepository(prisma as unknown as PrismaClient);

    const result = await repo.findLatestDelivered("user-1");

    expect(prisma.lessonLog.findFirst).toHaveBeenCalledWith({
      where: { userId: "user-1", deliveredAt: { not: null } },
      orderBy: { deliveredAt: "desc" },
    });
    expect(result?.lessonId).toBe("lesson-1");
  });

  it("confirmLatestDeliveredRead sets readConfirmedAt when unset", async () => {
    const prisma = {
      lessonLog: {
        findFirst: vi.fn().mockResolvedValue(logRow),
        update: vi.fn().mockResolvedValue({ ...logRow, readConfirmedAt: now }),
      },
    };
    const repo = new LessonLogRepository(prisma as unknown as PrismaClient);

    const result = await repo.confirmLatestDeliveredRead("user-1");

    expect(result).toEqual({ lessonLogId: "log-1", lessonId: "lesson-1" });
    expect(prisma.lessonLog.update).toHaveBeenCalledWith({
      where: { id: "log-1" },
      data: { readConfirmedAt: expect.any(Date) },
    });
  });

  it("confirmLatestDeliveredRead is idempotent when already confirmed", async () => {
    const prisma = {
      lessonLog: {
        findFirst: vi.fn().mockResolvedValue({ ...logRow, readConfirmedAt: now }),
        update: vi.fn(),
      },
    };
    const repo = new LessonLogRepository(prisma as unknown as PrismaClient);

    const result = await repo.confirmLatestDeliveredRead("user-1");

    expect(result).toEqual({ lessonLogId: "log-1", lessonId: "lesson-1" });
    expect(prisma.lessonLog.update).not.toHaveBeenCalled();
  });

  it("confirmLatestDeliveredRead returns null when nothing delivered", async () => {
    const prisma = {
      lessonLog: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };
    const repo = new LessonLogRepository(prisma as unknown as PrismaClient);

    expect(await repo.confirmLatestDeliveredRead("user-1")).toBeNull();
  });

  it("listUnconfirmedDeliveriesOlderThan filters by cutoff and active enrolment", async () => {
    const cutoff = new Date("2026-07-09T08:00:00.000Z");
    const prisma = {
      lessonLog: {
        findMany: vi.fn().mockResolvedValue([logRow]),
      },
    };
    const repo = new LessonLogRepository(prisma as unknown as PrismaClient);

    const result = await repo.listUnconfirmedDeliveriesOlderThan(cutoff);

    expect(prisma.lessonLog.findMany).toHaveBeenCalledWith({
      where: {
        deliveredAt: { not: null, lte: cutoff },
        readConfirmedAt: null,
        user: {
          enrolments: {
            some: { status: "active" },
          },
        },
      },
      orderBy: { deliveredAt: "asc" },
    });
    expect(result).toHaveLength(1);
  });

  it("countDeliveredForWeek scopes by course week", async () => {
    const prisma = {
      lessonLog: {
        count: vi.fn().mockResolvedValue(5),
      },
    };
    const repo = new LessonLogRepository(prisma as unknown as PrismaClient);
    expect(await repo.countDeliveredForWeek("user-1", "course-1", 1)).toBe(5);
    expect(prisma.lessonLog.count).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        deliveredAt: { not: null },
        lesson: { courseId: "course-1", weekNumber: 1 },
      },
    });
  });
});
