import type { PrismaClient } from "@prisma/client";
import type { EnrolmentRepository } from "./enrolment-repository.js";
import type { QuizAttemptRepository } from "./quiz-attempt-repository.js";
import type { CourseDto, EnrolmentDto } from "./types.js";

export type LearnerProgressDto = {
  courseId: string;
  courseTitle: string;
  currentWeek: number;
  currentLesson: number;
  totalLessons: number;
  lessonsDelivered: number;
  lessonsConfirmed: number;
  quizzesPassed: number;
  quizzesAttempted: number;
  assignmentsSubmitted: number;
  /** Average best attempt score as percent (0–100), or null if none. */
  avgBestScorePct: number | null;
};

export type ProgressLookup =
  { status: "ok"; progress: LearnerProgressDto } | { status: "no_enrolment" };

export interface CourseTitlePort {
  findById(courseId: string): Promise<Pick<CourseDto, "id" | "title" | "totalLessons"> | null>;
}

/**
 * Aggregate My Progress for USSD / keywords (S5-10 / AS-10 / TC-11).
 */
export class ProgressService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly enrolments: EnrolmentRepository,
    private readonly attempts: QuizAttemptRepository,
    private readonly courses: CourseTitlePort
  ) {}

  async getForUser(userId: string): Promise<ProgressLookup> {
    const enrolment = await this.enrolments.getActiveEnrolment(userId);
    if (!enrolment) {
      return { status: "no_enrolment" };
    }
    return { status: "ok", progress: await this.buildProgress(userId, enrolment) };
  }

  private async buildProgress(
    userId: string,
    enrolment: EnrolmentDto
  ): Promise<LearnerProgressDto> {
    const course = await this.courses.findById(enrolment.courseId);
    const courseTitle = course?.title ?? "Course";
    const totalLessons = course?.totalLessons ?? 50;

    const [
      lessonsDelivered,
      lessonsConfirmed,
      quizzesPassed,
      attemptedQuizzes,
      assignmentsSubmitted,
    ] = await Promise.all([
      this.prisma.lessonLog.count({
        where: {
          userId,
          deliveredAt: { not: null },
          lesson: { courseId: enrolment.courseId },
        },
      }),
      this.prisma.lessonLog.count({
        where: {
          userId,
          readConfirmedAt: { not: null },
          lesson: { courseId: enrolment.courseId },
        },
      }),
      this.attempts.countPassedWeeks(userId, enrolment.courseId),
      this.prisma.quizAttempt.findMany({
        where: { userId, quiz: { courseId: enrolment.courseId } },
        distinct: ["quizId"],
        select: { quizId: true },
      }),
      this.prisma.assignment.count({
        where: {
          userId,
          courseId: enrolment.courseId,
          submitted: true,
        },
      }),
    ]);

    const quizzesAttempted = attemptedQuizzes.length;
    let avgBestScorePct: number | null = null;
    if (quizzesAttempted > 0) {
      const bestScores: number[] = [];
      for (const row of attemptedQuizzes) {
        const best = await this.attempts.findBestAttempt(userId, row.quizId);
        if (best) {
          bestScores.push(best.score);
        }
      }
      if (bestScores.length > 0) {
        const avg = bestScores.reduce((a, b) => a + b, 0) / bestScores.length;
        avgBestScorePct = Math.round((avg / 5) * 100);
      }
    }

    return {
      courseId: enrolment.courseId,
      courseTitle,
      currentWeek: enrolment.currentWeek,
      currentLesson: enrolment.currentLesson,
      totalLessons,
      lessonsDelivered,
      lessonsConfirmed,
      quizzesPassed,
      quizzesAttempted,
      assignmentsSubmitted,
      avgBestScorePct,
    };
  }
}
