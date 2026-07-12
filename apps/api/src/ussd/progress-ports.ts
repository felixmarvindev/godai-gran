import type { PrismaClient } from "@prisma/client";
import type { UssdProgressLookup, UssdProgressPort } from "@godai/channels";
import {
  CourseRepository,
  EnrolmentRepository,
  ProgressService,
  QuizAttemptRepository,
} from "@godai/gran";

export function createUssdProgressPort(prisma: PrismaClient): UssdProgressPort {
  const enrolments = new EnrolmentRepository(prisma);
  const attempts = new QuizAttemptRepository(prisma);
  const courseRepo = new CourseRepository(prisma);
  const service = new ProgressService(prisma, enrolments, attempts, {
    findById: (id) => courseRepo.findCourseById(id),
  });

  return {
    async getProgress(userId: string): Promise<UssdProgressLookup> {
      const result = await service.getForUser(userId);
      if (result.status === "no_enrolment") {
        return { status: "no_enrolment" };
      }
      const p = result.progress;
      return {
        status: "ok",
        progress: {
          courseTitle: p.courseTitle,
          currentWeek: p.currentWeek,
          currentLesson: p.currentLesson,
          totalLessons: p.totalLessons,
          lessonsDelivered: p.lessonsDelivered,
          lessonsConfirmed: p.lessonsConfirmed,
          quizzesPassed: p.quizzesPassed,
          quizzesAttempted: p.quizzesAttempted,
          assignmentsSubmitted: p.assignmentsSubmitted,
          avgBestScorePct: p.avgBestScorePct,
        },
      };
    },
  };
}
