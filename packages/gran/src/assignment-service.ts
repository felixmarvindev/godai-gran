import type { EnrolmentRepository } from "./enrolment-repository.js";
import type { LessonLogRepository } from "./lesson-log-repository.js";
import type { AssignmentRepository } from "./assignment-repository.js";
import { QUIZ_LESSONS_PER_WEEK } from "./quiz-service.js";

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

    const weekNumber = await this.resolveWeek(userId, enrolment.courseId, enrolment.currentWeek);

    const { alreadySubmitted } = await this.assignments.markSubmitted(
      userId,
      enrolment.courseId,
      weekNumber
    );

    return { status: "submitted", weekNumber, alreadySubmitted };
  }

  private async resolveWeek(userId: string, courseId: string, preferWeek: number): Promise<number> {
    for (let week = preferWeek; week >= 1; week -= 1) {
      const delivered = await this.lessonLogs.countDeliveredForWeek(userId, courseId, week);
      if (delivered < QUIZ_LESSONS_PER_WEEK) {
        continue;
      }
      const existing = await this.assignments.findByUserCourseWeek(userId, courseId, week);
      if (!existing?.submitted) {
        return week;
      }
    }
    return Math.max(1, preferWeek);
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
