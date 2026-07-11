/** GRAN learning domain — courses, enrolments, quizzes, certificates */
export const GRAN_MODULE = "gran" as const;

/** Pilot course slug (seeded in prisma/seeds/course.ts) */
export const AVOCADO_COURSE_SLUG = "avocado-farming" as const;

export { CourseRepository } from "./course-repository.js";
export { EnrolmentRepository } from "./enrolment-repository.js";
export type { CourseDto, CreateEnrolmentInput, EnrolmentDto } from "./types.js";
