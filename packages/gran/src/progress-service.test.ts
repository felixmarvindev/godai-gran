import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { EnrolmentRepository } from "./enrolment-repository.js";
import type { QuizAttemptRepository } from "./quiz-attempt-repository.js";
import { ProgressService } from "./progress-service.js";
import type { EnrolmentDto } from "./types.js";

const now = new Date("2026-07-12T15:00:00.000Z");

const enrolment: EnrolmentDto = {
  id: "enr-1",
  userId: "user-1",
  courseId: "course-1",
  currentWeek: 3,
  currentLesson: 13,
  status: "active",
  createdAt: now,
  updatedAt: now,
};

describe("ProgressService", () => {
  it("aggregates lessons, quizzes, assignments (TC-11)", async () => {
    const enrolments = {
      getActiveEnrolment: vi.fn().mockResolvedValue(enrolment),
    } as unknown as EnrolmentRepository;

    const attempts = {
      countPassedWeeks: vi.fn().mockResolvedValue(2),
      findBestAttempt: vi
        .fn()
        .mockResolvedValueOnce({ score: 4 })
        .mockResolvedValueOnce({ score: 5 }),
    } as unknown as QuizAttemptRepository;

    const courses = {
      findById: vi.fn().mockResolvedValue({
        id: "course-1",
        title: "Commercial Avocado Farming",
        totalLessons: 50,
      }),
    };

    const prisma = {
      lessonLog: {
        count: vi.fn().mockResolvedValueOnce(12).mockResolvedValueOnce(10),
      },
      quizAttempt: {
        findMany: vi.fn().mockResolvedValue([{ quizId: "q1" }, { quizId: "q2" }]),
      },
      assignment: {
        count: vi.fn().mockResolvedValue(1),
      },
    } as unknown as PrismaClient;

    const service = new ProgressService(prisma, enrolments, attempts, courses);
    const result = await service.getForUser("user-1");

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.progress).toMatchObject({
      courseTitle: "Commercial Avocado Farming",
      currentWeek: 3,
      currentLesson: 13,
      totalLessons: 50,
      lessonsDelivered: 12,
      lessonsConfirmed: 10,
      quizzesPassed: 2,
      quizzesAttempted: 2,
      assignmentsSubmitted: 1,
      avgBestScorePct: 90,
    });
  });

  it("returns no_enrolment when inactive", async () => {
    const enrolments = {
      getActiveEnrolment: vi.fn().mockResolvedValue(null),
    } as unknown as EnrolmentRepository;
    const service = new ProgressService(
      {} as PrismaClient,
      enrolments,
      {} as QuizAttemptRepository,
      { findById: vi.fn() }
    );
    expect(await service.getForUser("user-1")).toEqual({ status: "no_enrolment" });
  });
});
