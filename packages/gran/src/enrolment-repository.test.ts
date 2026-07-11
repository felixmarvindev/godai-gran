import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { ConflictError } from "@godai/platform-kernel";
import { EnrolmentRepository } from "./enrolment-repository.js";

const now = new Date("2026-07-08T12:00:00.000Z");

const activeEnrolment = {
  id: "enrol-1",
  userId: "user-1",
  courseId: "course-1",
  currentWeek: 1,
  currentLesson: 1,
  status: "active" as const,
  createdAt: now,
  updatedAt: now,
};

describe("EnrolmentRepository", () => {
  it("getActiveEnrolment returns the active enrolment for a user", async () => {
    const prisma = {
      enrolment: {
        findFirst: vi.fn().mockResolvedValue(activeEnrolment),
      },
    };
    const repo = new EnrolmentRepository(prisma as unknown as PrismaClient);

    const result = await repo.getActiveEnrolment("user-1");

    expect(prisma.enrolment.findFirst).toHaveBeenCalledWith({
      where: { userId: "user-1", status: "active" },
      orderBy: { createdAt: "desc" },
    });
    expect(result).toEqual(activeEnrolment);
  });

  it("getActiveEnrolment returns null when none active", async () => {
    const prisma = {
      enrolment: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };
    const repo = new EnrolmentRepository(prisma as unknown as PrismaClient);

    expect(await repo.getActiveEnrolment("user-1")).toBeNull();
  });

  it("createEnrolment defaults week/lesson/status", async () => {
    const prisma = {
      enrolment: {
        create: vi.fn().mockResolvedValue(activeEnrolment),
      },
    };
    const repo = new EnrolmentRepository(prisma as unknown as PrismaClient);

    const result = await repo.createEnrolment({
      userId: "user-1",
      courseId: "course-1",
    });

    expect(prisma.enrolment.create).toHaveBeenCalledWith({
      data: {
        userId: "user-1",
        courseId: "course-1",
        currentWeek: 1,
        currentLesson: 1,
        status: "active",
      },
    });
    expect(result.id).toBe("enrol-1");
  });

  it("createEnrolment throws ConflictError on unique constraint", async () => {
    const prisma = {
      enrolment: {
        create: vi.fn().mockRejectedValue({ code: "P2002" }),
      },
    };
    const repo = new EnrolmentRepository(prisma as unknown as PrismaClient);

    await expect(
      repo.createEnrolment({ userId: "user-1", courseId: "course-1" })
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
