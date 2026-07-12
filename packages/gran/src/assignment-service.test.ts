import { describe, expect, it, vi } from "vitest";
import type { AssignmentRepository } from "./assignment-repository.js";
import type { EnrolmentRepository } from "./enrolment-repository.js";
import type { LessonLogRepository } from "./lesson-log-repository.js";
import { AssignmentService, formatAssignmentDoneReply } from "./assignment-service.js";
import type { EnrolmentDto } from "./types.js";

const now = new Date("2026-07-12T16:00:00.000Z");

const enrolment: EnrolmentDto = {
  id: "enr-1",
  userId: "user-1",
  courseId: "course-1",
  currentWeek: 2,
  currentLesson: 6,
  status: "active",
  createdAt: now,
  updatedAt: now,
};

describe("AssignmentService", () => {
  it("marks week 1 DONE when week 1 has 5 deliveries and not submitted", async () => {
    const enrolments = {
      getActiveEnrolment: vi.fn().mockResolvedValue(enrolment),
    } as unknown as EnrolmentRepository;
    const lessonLogs = {
      countDeliveredForWeek: vi.fn().mockImplementation(async (_u, _c, week: number) => {
        return week === 1 ? 5 : 0;
      }),
    } as unknown as LessonLogRepository;
    const assignments = {
      findByUserCourseWeek: vi.fn().mockResolvedValue(null),
      markSubmitted: vi.fn().mockResolvedValue({
        assignment: { weekNumber: 1, submitted: true },
        alreadySubmitted: false,
      }),
    } as unknown as AssignmentRepository;

    const service = new AssignmentService(enrolments, lessonLogs, assignments);
    const result = await service.markDone("user-1");

    expect(result).toEqual({
      status: "submitted",
      weekNumber: 1,
      alreadySubmitted: false,
    });
    expect(assignments.markSubmitted).toHaveBeenCalledWith("user-1", "course-1", 1);
  });

  it("is idempotent when already submitted", async () => {
    const enrolments = {
      getActiveEnrolment: vi.fn().mockResolvedValue({ ...enrolment, currentWeek: 1 }),
    } as unknown as EnrolmentRepository;
    const lessonLogs = {
      countDeliveredForWeek: vi.fn().mockResolvedValue(5),
    } as unknown as LessonLogRepository;
    const assignments = {
      findByUserCourseWeek: vi.fn().mockResolvedValue({ submitted: true }),
      markSubmitted: vi.fn().mockResolvedValue({
        assignment: { weekNumber: 1, submitted: true },
        alreadySubmitted: true,
      }),
    } as unknown as AssignmentRepository;

    const service = new AssignmentService(enrolments, lessonLogs, assignments);
    // resolveWeek skips already-submitted weeks with 5 deliveries → falls back to preferWeek
    // Then markSubmitted returns alreadySubmitted
    // Actually findByUserCourseWeek returns submitted so resolveWeek continues to week 0 → preferWeek 1
    // Wait: for week=1, existing.submitted true → continue loop → return preferWeek 1
    // markSubmitted called with week 1, alreadySubmitted true
    const result = await service.markDone("user-1");
    expect(result.status).toBe("submitted");
    if (result.status === "submitted") {
      expect(result.alreadySubmitted).toBe(true);
    }
  });

  it("returns no_enrolment without active enrolment", async () => {
    const enrolments = {
      getActiveEnrolment: vi.fn().mockResolvedValue(null),
    } as unknown as EnrolmentRepository;
    const service = new AssignmentService(
      enrolments,
      {} as LessonLogRepository,
      {} as AssignmentRepository
    );
    expect(await service.markDone("user-1")).toEqual({ status: "no_enrolment" });
  });
});

describe("formatAssignmentDoneReply", () => {
  it("acks new and duplicate submissions", () => {
    expect(
      formatAssignmentDoneReply({
        status: "submitted",
        weekNumber: 1,
        alreadySubmitted: false,
      })
    ).toContain("Week 1 assignment received");
    expect(
      formatAssignmentDoneReply({
        status: "submitted",
        weekNumber: 1,
        alreadySubmitted: true,
      })
    ).toContain("already recorded");
  });
});
