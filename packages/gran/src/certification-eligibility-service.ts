import type { PrismaClient } from "@prisma/client";
import type { AssignmentRepository } from "./assignment-repository.js";
import type { QuizAttemptRepository } from "./quiz-attempt-repository.js";

/** ADR-001 / certification-rules thresholds. */
export const CERT_REQUIRED_LESSONS_DELIVERED = 50 as const;
export const CERT_REQUIRED_QUIZ_WEEKS_ATTEMPTED = 10 as const;
export const CERT_REQUIRED_WEEKS_PASSED = 7 as const;
export const CERT_REQUIRED_ASSIGNMENTS = 7 as const;
export const CERT_REQUIRED_CONFIRMATIONS = 40 as const;

export type EligibilityCounts = {
  lessonsDelivered: number;
  quizWeeksAttempted: number;
  weeksPassed: number;
  assignmentsSubmitted: number;
  lessonsConfirmed: number;
};

export type EligibilityFailureReason =
  | "lessons_delivered"
  | "quiz_weeks_attempted"
  | "weeks_passed"
  | "assignments_submitted"
  | "lessons_confirmed";

export type EligibilityResult = {
  eligible: boolean;
  counts: EligibilityCounts;
  failures: EligibilityFailureReason[];
};

/**
 * Evaluate GRAN Avocado Farmer certification eligibility (ADR-001 / S6-03).
 */
export class CertificationEligibilityService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly attempts: QuizAttemptRepository,
    private readonly assignments: AssignmentRepository
  ) {}

  async evaluate(userId: string, courseId: string): Promise<EligibilityResult> {
    const [
      lessonsDelivered,
      lessonsConfirmed,
      quizWeeksAttempted,
      weeksPassed,
      assignmentsSubmitted,
    ] = await Promise.all([
      this.prisma.lessonLog.count({
        where: {
          userId,
          deliveredAt: { not: null },
          lesson: { courseId },
        },
      }),
      this.prisma.lessonLog.count({
        where: {
          userId,
          readConfirmedAt: { not: null },
          lesson: { courseId },
        },
      }),
      this.attempts.countAttemptedWeeks(userId, courseId),
      this.attempts.countPassedWeeks(userId, courseId),
      this.assignments.countSubmitted(userId, courseId),
    ]);

    const counts: EligibilityCounts = {
      lessonsDelivered,
      quizWeeksAttempted,
      weeksPassed,
      assignmentsSubmitted,
      lessonsConfirmed,
    };

    const failures: EligibilityFailureReason[] = [];
    if (lessonsDelivered < CERT_REQUIRED_LESSONS_DELIVERED) {
      failures.push("lessons_delivered");
    }
    if (quizWeeksAttempted < CERT_REQUIRED_QUIZ_WEEKS_ATTEMPTED) {
      failures.push("quiz_weeks_attempted");
    }
    if (weeksPassed < CERT_REQUIRED_WEEKS_PASSED) {
      failures.push("weeks_passed");
    }
    if (assignmentsSubmitted < CERT_REQUIRED_ASSIGNMENTS) {
      failures.push("assignments_submitted");
    }
    if (lessonsConfirmed < CERT_REQUIRED_CONFIRMATIONS) {
      failures.push("lessons_confirmed");
    }

    return {
      eligible: failures.length === 0,
      counts,
      failures,
    };
  }
}
