import { describe, expect, it, vi } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "@godai/platform-kernel";
import type { CourseRepository } from "./course-repository.js";
import type { EnrolmentRepository } from "./enrolment-repository.js";
import { EnrolmentService } from "./enrolment-service.js";
import type { CourseDto, EnrolmentDto } from "./types.js";

const now = new Date("2026-07-11T12:00:00.000Z");

const publishedCourse: CourseDto = {
  id: "course-1",
  verticalId: "vert-1",
  slug: "avocado-farming",
  title: "Commercial Avocado Farming",
  category: "Horticulture",
  durationWeeks: 10,
  totalLessons: 50,
  lessonsPerWeek: 5,
  passMarkPct: 70,
  minAssignments: 7,
  status: "published",
  createdAt: now,
  updatedAt: now,
};

const enrolment: EnrolmentDto = {
  id: "enrol-1",
  userId: "user-1",
  courseId: "course-1",
  currentWeek: 1,
  currentLesson: 1,
  status: "active",
  createdAt: now,
  updatedAt: now,
};

function createService(overrides?: {
  courses?: Partial<CourseRepository>;
  enrolments?: Partial<EnrolmentRepository>;
  onCreated?: ReturnType<typeof vi.fn>;
}) {
  const courses = {
    findCourseById: vi.fn().mockResolvedValue(publishedCourse),
    findCourseBySlug: vi.fn(),
    listPublishedCourses: vi.fn(),
    ...overrides?.courses,
  } as unknown as CourseRepository;

  const enrolments = {
    getActiveEnrolment: vi.fn().mockResolvedValue(null),
    createEnrolment: vi.fn().mockResolvedValue(enrolment),
    ...overrides?.enrolments,
  } as unknown as EnrolmentRepository;

  return {
    service: new EnrolmentService(courses, enrolments, overrides?.onCreated),
    courses,
    enrolments,
  };
}

describe("EnrolmentService", () => {
  it("enrol creates active enrolment at week 1 lesson 1 and emits event", async () => {
    const onCreated = vi.fn();
    const { service, enrolments } = createService({ onCreated });

    const result = await service.enrol("user-1", "course-1");

    expect(enrolments.createEnrolment).toHaveBeenCalledWith({
      userId: "user-1",
      courseId: "course-1",
      currentWeek: 1,
      currentLesson: 1,
      status: "active",
    });
    expect(result).toEqual(enrolment);
    expect(onCreated).toHaveBeenCalledWith({
      enrolmentId: "enrol-1",
      userId: "user-1",
      courseId: "course-1",
      courseTitle: "Commercial Avocado Farming",
    });
  });

  it("enrol rejects when user already has an active enrolment", async () => {
    const { service, enrolments } = createService({
      enrolments: {
        getActiveEnrolment: vi.fn().mockResolvedValue(enrolment),
        createEnrolment: vi.fn(),
      },
    });

    await expect(service.enrol("user-1", "course-2")).rejects.toBeInstanceOf(ConflictError);
    expect(enrolments.createEnrolment).not.toHaveBeenCalled();
  });

  it("enrol rejects unknown course", async () => {
    const { service } = createService({
      courses: { findCourseById: vi.fn().mockResolvedValue(null) },
    });

    await expect(service.enrol("user-1", "missing")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("enrol rejects unpublished course", async () => {
    const { service } = createService({
      courses: {
        findCourseById: vi.fn().mockResolvedValue({ ...publishedCourse, status: "draft" }),
      },
    });

    await expect(service.enrol("user-1", "course-1")).rejects.toBeInstanceOf(ValidationError);
  });

  it("getActiveEnrolment delegates to repository", async () => {
    const { service, enrolments } = createService({
      enrolments: {
        getActiveEnrolment: vi.fn().mockResolvedValue(enrolment),
        createEnrolment: vi.fn(),
      },
    });

    expect(await service.getActiveEnrolment("user-1")).toEqual(enrolment);
    expect(enrolments.getActiveEnrolment).toHaveBeenCalledWith("user-1");
  });
});
