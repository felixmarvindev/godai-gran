import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { QuizService } from "./quiz-service.js";
import {
  listEligibleQuizReminderTargets,
  resolveQuizUnlockedAt,
} from "./quiz-reminder-eligibility.js";

describe("resolveQuizUnlockedAt", () => {
  it("returns the 5th delivery timestamp", async () => {
    const times = [1, 2, 3, 4, 5].map((d) => new Date(`2026-07-0${d}T08:00:00.000Z`));
    const prisma = {
      lessonLog: {
        findMany: vi.fn().mockResolvedValue(times.map((deliveredAt) => ({ deliveredAt }))),
      },
    } as unknown as PrismaClient;

    const unlockedAt = await resolveQuizUnlockedAt(prisma, "u1", "c1", 1);
    expect(unlockedAt?.toISOString()).toBe("2026-07-05T08:00:00.000Z");
  });

  it("returns null when fewer than 5 deliveries", async () => {
    const prisma = {
      lessonLog: {
        findMany: vi.fn().mockResolvedValue([{ deliveredAt: new Date() }]),
      },
    } as unknown as PrismaClient;
    expect(await resolveQuizUnlockedAt(prisma, "u1", "c1", 1)).toBeNull();
  });
});

describe("listEligibleQuizReminderTargets", () => {
  const cutoff = new Date("2026-07-10T05:00:00.000Z");

  it("includes unlocked-not-passed older than cutoff; skips passed/blocked/fresh", async () => {
    const prisma = {
      enrolment: {
        findMany: vi.fn().mockResolvedValue([{ userId: "u1", courseId: "c1", currentWeek: 2 }]),
      },
      lessonLog: {
        findMany: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { lesson: { weekNumber: number } } }) => {
            const week = where.lesson.weekNumber;
            if (week === 1) {
              return [1, 2, 3, 4, 5].map((d) => ({
                deliveredAt: new Date(`2026-07-0${d}T08:00:00.000Z`),
              }));
            }
            // week 2 unlocked yesterday — too fresh
            return [1, 2, 3, 4, 5].map((d) => ({
              deliveredAt: new Date(`2026-07-1${d}T08:00:00.000Z`),
            }));
          }),
      },
    } as unknown as PrismaClient;

    const quizService = {
      getUnlockStatus: vi.fn().mockImplementation(async (_u, _c, week: number) => {
        if (week === 1) {
          return {
            unlocked: true,
            quiz: { id: "quiz-1" },
            alreadyPassed: false,
            blocked: false,
            attemptCount: 0,
            attemptsRemaining: 2,
          };
        }
        return {
          unlocked: true,
          quiz: { id: "quiz-2" },
          alreadyPassed: false,
          blocked: false,
          attemptCount: 0,
          attemptsRemaining: 2,
        };
      }),
    } as unknown as QuizService;

    const targets = await listEligibleQuizReminderTargets(prisma, quizService, cutoff);
    expect(targets).toHaveLength(1);
    expect(targets[0]).toMatchObject({
      userId: "u1",
      courseId: "c1",
      weekNumber: 1,
      quizId: "quiz-1",
    });
  });

  it("skips already passed and max attempts", async () => {
    const prisma = {
      enrolment: {
        findMany: vi.fn().mockResolvedValue([{ userId: "u1", courseId: "c1", currentWeek: 1 }]),
      },
      lessonLog: { findMany: vi.fn() },
    } as unknown as PrismaClient;

    const quizService = {
      getUnlockStatus: vi.fn().mockResolvedValue({
        unlocked: true,
        quiz: { id: "quiz-1" },
        alreadyPassed: true,
        blocked: false,
        attemptCount: 1,
        attemptsRemaining: 1,
      }),
    } as unknown as QuizService;

    expect(await listEligibleQuizReminderTargets(prisma, quizService, cutoff)).toEqual([]);
  });
});
