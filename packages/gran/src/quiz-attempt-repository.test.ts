import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { QuizAttemptRepository } from "./quiz-attempt-repository.js";

const now = new Date("2026-07-12T10:00:00.000Z");

const attemptRow = {
  id: "attempt-1",
  userId: "user-1",
  quizId: "quiz-1",
  score: 4,
  passed: true,
  attemptNumber: 1,
  channel: "ussd" as const,
  attemptedAt: now,
};

describe("QuizAttemptRepository", () => {
  it("countAttempts returns prisma count", async () => {
    const prisma = {
      quizAttempt: {
        count: vi.fn().mockResolvedValue(1),
      },
    };
    const repo = new QuizAttemptRepository(prisma as unknown as PrismaClient);
    expect(await repo.countAttempts("user-1", "quiz-1")).toBe(1);
    expect(prisma.quizAttempt.count).toHaveBeenCalledWith({
      where: { userId: "user-1", quizId: "quiz-1" },
    });
  });

  it("createAttempt inserts a row", async () => {
    const prisma = {
      quizAttempt: {
        create: vi.fn().mockResolvedValue(attemptRow),
      },
    };
    const repo = new QuizAttemptRepository(prisma as unknown as PrismaClient);

    const result = await repo.createAttempt({
      userId: "user-1",
      quizId: "quiz-1",
      score: 4,
      passed: true,
      attemptNumber: 1,
      channel: "ussd",
      attemptedAt: now,
    });

    expect(prisma.quizAttempt.create).toHaveBeenCalledWith({
      data: {
        userId: "user-1",
        quizId: "quiz-1",
        score: 4,
        passed: true,
        attemptNumber: 1,
        channel: "ussd",
        attemptedAt: now,
      },
    });
    expect(result.id).toBe("attempt-1");
    expect(result.passed).toBe(true);
  });

  it("createAttempt returns existing on unique conflict", async () => {
    const prisma = {
      quizAttempt: {
        create: vi.fn().mockRejectedValue({ code: "P2002" }),
        findUnique: vi.fn().mockResolvedValue(attemptRow),
      },
    };
    const repo = new QuizAttemptRepository(prisma as unknown as PrismaClient);

    const result = await repo.createAttempt({
      userId: "user-1",
      quizId: "quiz-1",
      score: 4,
      passed: true,
      attemptNumber: 1,
      channel: "ussd",
    });

    expect(result.id).toBe("attempt-1");
    expect(prisma.quizAttempt.findUnique).toHaveBeenCalledWith({
      where: {
        userId_quizId_attemptNumber: {
          userId: "user-1",
          quizId: "quiz-1",
          attemptNumber: 1,
        },
      },
    });
  });

  it("findBestAttempt orders by score desc", async () => {
    const prisma = {
      quizAttempt: {
        findMany: vi.fn().mockResolvedValue([attemptRow]),
      },
    };
    const repo = new QuizAttemptRepository(prisma as unknown as PrismaClient);
    const best = await repo.findBestAttempt("user-1", "quiz-1");
    expect(prisma.quizAttempt.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1", quizId: "quiz-1" },
      orderBy: [{ score: "desc" }, { attemptNumber: "asc" }],
      take: 1,
    });
    expect(best?.score).toBe(4);
  });

  it("countPassedWeeks uses distinct quizId", async () => {
    const prisma = {
      quizAttempt: {
        findMany: vi.fn().mockResolvedValue([{ quizId: "quiz-1" }, { quizId: "quiz-2" }]),
      },
    };
    const repo = new QuizAttemptRepository(prisma as unknown as PrismaClient);
    expect(await repo.countPassedWeeks("user-1", "course-1")).toBe(2);
    expect(prisma.quizAttempt.findMany).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        passed: true,
        quiz: { courseId: "course-1" },
      },
      distinct: ["quizId"],
      select: { quizId: true },
    });
  });

  it("countAttemptedWeeks uses distinct quizId", async () => {
    const prisma = {
      quizAttempt: {
        findMany: vi.fn().mockResolvedValue([{ quizId: "quiz-1" }, { quizId: "quiz-2" }]),
      },
    };
    const repo = new QuizAttemptRepository(prisma as unknown as PrismaClient);
    expect(await repo.countAttemptedWeeks("user-1", "course-1")).toBe(2);
  });
});
