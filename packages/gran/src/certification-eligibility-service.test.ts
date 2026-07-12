import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { AssignmentRepository } from "./assignment-repository.js";
import type { QuizAttemptRepository } from "./quiz-attempt-repository.js";
import {
  CERT_REQUIRED_ASSIGNMENTS,
  CERT_REQUIRED_CONFIRMATIONS,
  CERT_REQUIRED_LESSONS_DELIVERED,
  CERT_REQUIRED_QUIZ_WEEKS_ATTEMPTED,
  CERT_REQUIRED_WEEKS_PASSED,
  CertificationEligibilityService,
} from "./certification-eligibility-service.js";

function mockPrisma(delivered: number, confirmed: number) {
  return {
    lessonLog: {
      count: vi.fn().mockResolvedValueOnce(delivered).mockResolvedValueOnce(confirmed),
    },
  } as unknown as PrismaClient;
}

describe("CertificationEligibilityService (ADR-001 / S6-03)", () => {
  it("exposes canonical thresholds", () => {
    expect(CERT_REQUIRED_LESSONS_DELIVERED).toBe(50);
    expect(CERT_REQUIRED_QUIZ_WEEKS_ATTEMPTED).toBe(10);
    expect(CERT_REQUIRED_WEEKS_PASSED).toBe(7);
    expect(CERT_REQUIRED_ASSIGNMENTS).toBe(7);
    expect(CERT_REQUIRED_CONFIRMATIONS).toBe(40);
  });

  it("returns eligible when all thresholds met (AS-09)", async () => {
    const prisma = mockPrisma(50, 40);
    const attempts = {
      countAttemptedWeeks: vi.fn().mockResolvedValue(10),
      countPassedWeeks: vi.fn().mockResolvedValue(7),
    } as unknown as QuizAttemptRepository;
    const assignments = {
      countSubmitted: vi.fn().mockResolvedValue(7),
    } as unknown as AssignmentRepository;

    const service = new CertificationEligibilityService(prisma, attempts, assignments);
    const result = await service.evaluate("user-1", "course-1");

    expect(result.eligible).toBe(true);
    expect(result.failures).toEqual([]);
    expect(result.counts).toEqual({
      lessonsDelivered: 50,
      quizWeeksAttempted: 10,
      weeksPassed: 7,
      assignmentsSubmitted: 7,
      lessonsConfirmed: 40,
    });
  });

  it("lists failures when under thresholds (AS-09b)", async () => {
    const prisma = mockPrisma(48, 30);
    const attempts = {
      countAttemptedWeeks: vi.fn().mockResolvedValue(9),
      countPassedWeeks: vi.fn().mockResolvedValue(6),
    } as unknown as QuizAttemptRepository;
    const assignments = {
      countSubmitted: vi.fn().mockResolvedValue(5),
    } as unknown as AssignmentRepository;

    const service = new CertificationEligibilityService(prisma, attempts, assignments);
    const result = await service.evaluate("user-1", "course-1");

    expect(result.eligible).toBe(false);
    expect(result.failures).toEqual([
      "lessons_delivered",
      "quiz_weeks_attempted",
      "weeks_passed",
      "assignments_submitted",
      "lessons_confirmed",
    ]);
  });

  it("passes with more than minimum weeks passed", async () => {
    const prisma = mockPrisma(50, 45);
    const attempts = {
      countAttemptedWeeks: vi.fn().mockResolvedValue(10),
      countPassedWeeks: vi.fn().mockResolvedValue(9),
    } as unknown as QuizAttemptRepository;
    const assignments = {
      countSubmitted: vi.fn().mockResolvedValue(10),
    } as unknown as AssignmentRepository;

    const service = new CertificationEligibilityService(prisma, attempts, assignments);
    expect((await service.evaluate("u", "c")).eligible).toBe(true);
  });
});
