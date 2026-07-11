import { ConflictError, NotFoundError, ValidationError } from "@godai/platform-kernel";
import type { CourseRepository } from "./course-repository.js";
import type { EnrolmentRepository } from "./enrolment-repository.js";
import type { EnrolmentDto } from "./types.js";

/** Payload for gran.enrolment.created (v1) — domain-events.md */
export type EnrolmentCreatedEvent = {
  enrolmentId: string;
  userId: string;
  courseId: string;
  courseTitle: string;
};

export type EnrolmentCreatedHandler = (event: EnrolmentCreatedEvent) => void | Promise<void>;

export class EnrolmentService {
  constructor(
    private readonly courses: CourseRepository,
    private readonly enrolments: EnrolmentRepository,
    private readonly onEnrolmentCreated?: EnrolmentCreatedHandler
  ) {}

  async getActiveEnrolment(userId: string): Promise<EnrolmentDto | null> {
    return this.enrolments.getActiveEnrolment(userId);
  }

  /**
   * Create an active enrolment. MVP: one active enrolment per user (any course).
   */
  async enrol(userId: string, courseId: string): Promise<EnrolmentDto> {
    const active = await this.enrolments.getActiveEnrolment(userId);
    if (active) {
      throw new ConflictError("You already have an active enrolment");
    }

    const course = await this.courses.findCourseById(courseId);
    if (!course) {
      throw new NotFoundError("Course not found");
    }
    if (course.status !== "published") {
      throw new ValidationError("Course is not available for enrolment");
    }

    const enrolment = await this.enrolments.createEnrolment({
      userId,
      courseId,
      currentWeek: 1,
      currentLesson: 1,
      status: "active",
    });

    if (this.onEnrolmentCreated) {
      await this.onEnrolmentCreated({
        enrolmentId: enrolment.id,
        userId: enrolment.userId,
        courseId: enrolment.courseId,
        courseTitle: course.title,
      });
    }

    return enrolment;
  }
}
