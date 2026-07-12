import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { AssignmentRepository } from "./assignment-repository.js";

const now = new Date("2026-07-12T16:00:00.000Z");

const row = {
  id: "asg-1",
  userId: "user-1",
  courseId: "course-1",
  weekNumber: 1,
  submitted: true,
  submittedAt: now,
  createdAt: now,
  updatedAt: now,
};

describe("AssignmentRepository", () => {
  it("markSubmitted creates a new row", async () => {
    const prisma = {
      assignment: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue(row),
      },
    };
    const repo = new AssignmentRepository(prisma as unknown as PrismaClient);
    const result = await repo.markSubmitted("user-1", "course-1", 1, now);
    expect(result.alreadySubmitted).toBe(false);
    expect(prisma.assignment.create).toHaveBeenCalled();
  });

  it("markSubmitted is idempotent when already submitted", async () => {
    const prisma = {
      assignment: {
        findUnique: vi.fn().mockResolvedValue(row),
      },
    };
    const repo = new AssignmentRepository(prisma as unknown as PrismaClient);
    const result = await repo.markSubmitted("user-1", "course-1", 1);
    expect(result.alreadySubmitted).toBe(true);
  });
});
