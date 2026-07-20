import { describe, expect, it, vi } from "vitest";
import type { AssignmentRepository } from "./assignment-repository.js";
import type { EnrolmentRepository } from "./enrolment-repository.js";
import type { LessonLogRepository } from "./lesson-log-repository.js";
import { AssignmentProofService } from "./assignment-proof-service.js";
import type { EnrolmentDto } from "./types.js";

const now = new Date("2026-07-12T16:00:00.000Z");

const enrolment: EnrolmentDto = {
  id: "enr-1",
  userId: "user-1",
  courseId: "course-1",
  currentWeek: 1,
  currentLesson: 5,
  status: "active",
  createdAt: now,
  updatedAt: now,
};

describe("AssignmentProofService (S10-03)", () => {
  it("attaches media to open week and marks pending_review", async () => {
    const linkMedia = vi.fn().mockResolvedValue(undefined);
    const enrolments = {
      getActiveEnrolment: vi.fn().mockResolvedValue(enrolment),
    } as unknown as EnrolmentRepository;
    const lessonLogs = {
      countDeliveredForWeek: vi.fn().mockResolvedValue(5),
    } as unknown as LessonLogRepository;
    const assignments = {
      findByUserCourseWeek: vi.fn().mockResolvedValue(null),
      ensureSubmittedWithProof: vi.fn().mockResolvedValue({
        assignment: {
          id: "a1",
          userId: "user-1",
          courseId: "course-1",
          weekNumber: 1,
          submitted: true,
          submittedAt: now,
          proofStatus: "pending_review",
          proofReviewedAt: null,
          proofReviewedBy: null,
          proofReviewNote: null,
          createdAt: now,
          updatedAt: now,
        },
        alreadySubmitted: false,
      }),
    } as unknown as AssignmentRepository;

    const service = new AssignmentProofService(enrolments, lessonLogs, assignments, linkMedia);
    const result = await service.attachMediaProof({
      userId: "user-1",
      mediaAssetId: "media-1",
    });

    expect(result).toMatchObject({
      status: "attached",
      weekNumber: 1,
      alreadySubmitted: false,
    });
    expect(assignments.ensureSubmittedWithProof).toHaveBeenCalledWith({
      userId: "user-1",
      courseId: "course-1",
      weekNumber: 1,
      proofStatus: "pending_review",
    });
    expect(linkMedia).toHaveBeenCalledWith({
      mediaAssetId: "media-1",
      assignmentId: "a1",
    });
  });

  it("approves and flags proof", async () => {
    const base = {
      id: "a1",
      userId: "user-1",
      courseId: "course-1",
      weekNumber: 1,
      submitted: true,
      submittedAt: now,
      proofStatus: "pending_review" as const,
      proofReviewedAt: null,
      proofReviewedBy: null,
      proofReviewNote: null,
      createdAt: now,
      updatedAt: now,
    };
    const assignments = {
      findById: vi.fn().mockResolvedValue(base),
      setProofReview: vi.fn().mockImplementation(async (input: { proofStatus: string }) => ({
        ...base,
        proofStatus: input.proofStatus,
        proofReviewedAt: now,
        proofReviewedBy: "admin-1",
      })),
    } as unknown as AssignmentRepository;

    const service = new AssignmentProofService(
      {} as EnrolmentRepository,
      {} as LessonLogRepository,
      assignments,
      async () => undefined
    );

    const approved = await service.reviewProof({
      assignmentId: "a1",
      action: "approve",
      reviewedBy: "admin-1",
    });
    expect(approved).toMatchObject({
      status: "updated",
      assignment: { proofStatus: "approved" },
    });

    const flagged = await service.reviewProof({
      assignmentId: "a1",
      action: "flag",
      reviewedBy: "admin-1",
      note: "unclear photo",
    });
    expect(flagged).toMatchObject({
      status: "updated",
      assignment: { proofStatus: "flagged" },
    });
  });
});
