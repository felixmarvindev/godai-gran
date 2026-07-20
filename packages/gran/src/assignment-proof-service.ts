/**
 * Assignment proof attach + review (S10-03).
 * Media during an open week counts as DONE + pending_review; DONE keyword remains fallback.
 */

import type { EnrolmentRepository } from "./enrolment-repository.js";
import type { LessonLogRepository } from "./lesson-log-repository.js";
import type {
  AssignmentRepository,
  AssignmentDto,
  AssignmentProofStatus,
} from "./assignment-repository.js";
import { QUIZ_LESSONS_PER_WEEK } from "./quiz-service.js";

export type { AssignmentProofStatus } from "./assignment-repository.js";
export { ASSIGNMENT_PROOF_STATUSES, isAssignmentProofStatus } from "./assignment-repository.js";

export type AttachProofResult =
  | {
      status: "attached";
      assignment: AssignmentDto;
      weekNumber: number;
      alreadySubmitted: boolean;
    }
  | { status: "no_enrolment" }
  | { status: "no_user" };

export type ReviewProofResult =
  | { status: "updated"; assignment: AssignmentDto }
  | { status: "not_found" }
  | { status: "invalid_status" };

/**
 * Resolves open assignment week and attaches stored media as proof (S10-03).
 */
export class AssignmentProofService {
  constructor(
    private readonly enrolments: EnrolmentRepository,
    private readonly lessonLogs: LessonLogRepository,
    private readonly assignments: AssignmentRepository,
    private readonly linkMedia: (input: {
      mediaAssetId: string;
      assignmentId: string;
    }) => Promise<void>
  ) {}

  async attachMediaProof(input: {
    userId: string;
    mediaAssetId: string;
  }): Promise<AttachProofResult> {
    const enrolment = await this.enrolments.getActiveEnrolment(input.userId);
    if (!enrolment) {
      return { status: "no_enrolment" };
    }

    const weekNumber = await resolveOpenAssignmentWeek(
      this.lessonLogs,
      this.assignments,
      input.userId,
      enrolment.courseId,
      enrolment.currentWeek
    );

    const { assignment, alreadySubmitted } = await this.assignments.ensureSubmittedWithProof({
      userId: input.userId,
      courseId: enrolment.courseId,
      weekNumber,
      proofStatus: "pending_review",
    });

    await this.linkMedia({
      mediaAssetId: input.mediaAssetId,
      assignmentId: assignment.id,
    });

    return {
      status: "attached",
      assignment,
      weekNumber,
      alreadySubmitted,
    };
  }

  async reviewProof(input: {
    assignmentId: string;
    action: "approve" | "flag";
    reviewedBy: string;
    note?: string;
  }): Promise<ReviewProofResult> {
    const existing = await this.assignments.findById(input.assignmentId);
    if (!existing) {
      return { status: "not_found" };
    }

    const proofStatus: AssignmentProofStatus = input.action === "approve" ? "approved" : "flagged";

    const updated = await this.assignments.setProofReview({
      assignmentId: input.assignmentId,
      proofStatus,
      reviewedBy: input.reviewedBy,
      note: input.note,
    });

    return { status: "updated", assignment: updated };
  }
}

/** Shared week resolution with AssignmentService.markDone (S5-12 / S10-03). */
export async function resolveOpenAssignmentWeek(
  lessonLogs: LessonLogRepository,
  assignments: AssignmentRepository,
  userId: string,
  courseId: string,
  preferWeek: number
): Promise<number> {
  for (let week = preferWeek; week >= 1; week -= 1) {
    const delivered = await lessonLogs.countDeliveredForWeek(userId, courseId, week);
    if (delivered < QUIZ_LESSONS_PER_WEEK) {
      continue;
    }
    const existing = await assignments.findByUserCourseWeek(userId, courseId, week);
    if (!existing?.submitted) {
      return week;
    }
  }
  return Math.max(1, preferWeek);
}
