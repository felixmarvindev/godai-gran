import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { EnrolmentRepository } from "./enrolment-repository.js";

const now = new Date("2026-07-12T12:00:00.000Z");

const enrolmentRow = {
  id: "enr-1",
  userId: "user-1",
  courseId: "course-1",
  currentWeek: 1,
  currentLesson: 1,
  status: "active" as const,
  createdAt: now,
  updatedAt: now,
};

describe("EnrolmentRepository.updateProgress", () => {
  it("patches currentLesson, currentWeek, and optional status", async () => {
    const updated = {
      ...enrolmentRow,
      currentLesson: 2,
      currentWeek: 1,
    };
    const prisma = {
      enrolment: {
        update: vi.fn().mockResolvedValue(updated),
      },
    };
    const repo = new EnrolmentRepository(prisma as unknown as PrismaClient);

    const result = await repo.updateProgress("enr-1", {
      currentLesson: 2,
      currentWeek: 1,
      status: "active",
    });

    expect(prisma.enrolment.update).toHaveBeenCalledWith({
      where: { id: "enr-1" },
      data: {
        currentLesson: 2,
        currentWeek: 1,
        status: "active",
      },
    });
    expect(result.currentLesson).toBe(2);
  });

  it("findById returns mapped DTO", async () => {
    const prisma = {
      enrolment: {
        findUnique: vi.fn().mockResolvedValue(enrolmentRow),
      },
    };
    const repo = new EnrolmentRepository(prisma as unknown as PrismaClient);

    expect(await repo.findById("enr-1")).toEqual(enrolmentRow);
  });
});
