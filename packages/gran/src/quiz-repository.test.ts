import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { QuizRepository } from "./quiz-repository.js";

const now = new Date("2026-07-12T10:00:00.000Z");

const quizRow = {
  id: "quiz-1",
  courseId: "course-1",
  weekNumber: 1,
  createdAt: now,
  updatedAt: now,
};

const questionRow = {
  id: "q-1",
  quizId: "quiz-1",
  position: 1,
  prompt: "Week 1 quiz question 1",
  options: [
    { label: "A", text: "Option A", is_correct: false },
    { label: "B", text: "Option B", is_correct: true },
  ],
  createdAt: now,
  updatedAt: now,
};

describe("QuizRepository", () => {
  it("findQuizByCourseWeek returns quiz dto", async () => {
    const prisma = {
      quiz: {
        findUnique: vi.fn().mockResolvedValue(quizRow),
      },
    };
    const repo = new QuizRepository(prisma as unknown as PrismaClient);

    const result = await repo.findQuizByCourseWeek("course-1", 1);

    expect(prisma.quiz.findUnique).toHaveBeenCalledWith({
      where: { courseId_weekNumber: { courseId: "course-1", weekNumber: 1 } },
    });
    expect(result).toEqual({
      id: "quiz-1",
      courseId: "course-1",
      weekNumber: 1,
      createdAt: now,
      updatedAt: now,
    });
  });

  it("findQuizByCourseWeek returns null when missing", async () => {
    const prisma = {
      quiz: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
    };
    const repo = new QuizRepository(prisma as unknown as PrismaClient);
    expect(await repo.findQuizByCourseWeek("course-1", 99)).toBeNull();
  });

  it("listQuestions orders by position and maps is_correct", async () => {
    const prisma = {
      quizQuestion: {
        findMany: vi.fn().mockResolvedValue([questionRow]),
      },
    };
    const repo = new QuizRepository(prisma as unknown as PrismaClient);

    const questions = await repo.listQuestions("quiz-1");

    expect(prisma.quizQuestion.findMany).toHaveBeenCalledWith({
      where: { quizId: "quiz-1" },
      orderBy: { position: "asc" },
    });
    expect(questions).toHaveLength(1);
    expect(questions[0]?.options).toEqual([
      { label: "A", text: "Option A", isCorrect: false },
      { label: "B", text: "Option B", isCorrect: true },
    ]);
  });

  it("findById returns quiz", async () => {
    const prisma = {
      quiz: {
        findUnique: vi.fn().mockResolvedValue(quizRow),
      },
    };
    const repo = new QuizRepository(prisma as unknown as PrismaClient);
    const result = await repo.findById("quiz-1");
    expect(result?.weekNumber).toBe(1);
  });
});
