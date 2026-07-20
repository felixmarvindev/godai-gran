import type { EnrolmentRepository } from "./enrolment-repository.js";
import type { LessonLogRepository } from "./lesson-log-repository.js";
import type { AssignmentRepository } from "./assignment-repository.js";
import { resolveOpenAssignmentWeek } from "./assignment-proof-service.js";

export type MarkAssignmentDoneResult =
  | {
      status: "submitted";
      weekNumber: number;
      alreadySubmitted: boolean;
    }
  | { status: "no_enrolment" };

/**
 * Honor-system assignment DONE (AS-08 / S5-12).
 * Picks the latest week with ≥5 delivered lessons that is not yet submitted,
 * else falls back to enrolment.currentWeek.
 * Media proof path is AssignmentProofService (S10-03); DONE remains feature-phone fallback.
 */
export class AssignmentService {
  constructor(
    private readonly enrolments: EnrolmentRepository,
    private readonly lessonLogs: LessonLogRepository,
    private readonly assignments: AssignmentRepository
  ) {}

  async markDone(userId: string): Promise<MarkAssignmentDoneResult> {
    const enrolment = await this.enrolments.getActiveEnrolment(userId);
    if (!enrolment) {
      return { status: "no_enrolment" };
    }

    const weekNumber = await resolveOpenAssignmentWeek(
      this.lessonLogs,
      this.assignments,
      userId,
      enrolment.courseId,
      enrolment.currentWeek
    );

    const { alreadySubmitted } = await this.assignments.markSubmitted(
      userId,
      enrolment.courseId,
      weekNumber
    );

    return { status: "submitted", weekNumber, alreadySubmitted };
  }
}

export function formatAssignmentDoneReply(result: MarkAssignmentDoneResult): string {
  if (result.status === "no_enrolment") {
    return "No active course. Dial *384# to enrol, then reply DONE after your Friday task.";
  }
  if (result.alreadySubmitted) {
    return `Week ${result.weekNumber} assignment already recorded. Thank you! Dial *384# anytime.`;
  }
  return `Week ${result.weekNumber} assignment received. Thank you! Dial *384# for progress.`;
}
