import type { PrismaClient } from "@prisma/client";
import {
  chunkLessonForUssd,
  EnrolmentRepository,
  LessonLogRepository,
  LessonRepository,
} from "@godai/gran";
import {
  ussdLessonBodyCharBudget,
  type UssdLessonPort,
  type UssdTodaysLesson,
} from "@godai/channels";

/**
 * Always re-chunk from bodyText against the real USSD page budget.
 * DB ussd_screens were often chunked at 182 without reserving header/nav space.
 */
function toScreens(bodyText: string): string[] {
  const budget = ussdLessonBodyCharBudget(5);
  const raw = chunkLessonForUssd(bodyText, budget, 5);
  return raw.length > 0 ? raw : ["No lesson text."];
}

export function createUssdLessonPort(prisma: PrismaClient): UssdLessonPort {
  const lessonLogs = new LessonLogRepository(prisma);
  const lessons = new LessonRepository(prisma);
  const enrolments = new EnrolmentRepository(prisma);

  return {
    async getTodaysLesson(userId: string): Promise<UssdTodaysLesson | null> {
      const log = await lessonLogs.findLatestDelivered(userId);
      if (log) {
        const lesson = await lessons.findById(log.lessonId);
        if (!lesson) return null;
        return {
          lessonId: lesson.id,
          title: lesson.title,
          weekNumber: lesson.weekNumber,
          dayOfWeek: lesson.dayOfWeek,
          screens: toScreens(lesson.bodyText),
          alreadyConfirmed: log.readConfirmedAt !== null,
        };
      }

      const enrolment = await enrolments.getActiveEnrolment(userId);
      if (!enrolment) return null;
      const lesson = await lessons.getLessonForEnrolment(enrolment);
      if (!lesson) return null;
      return {
        lessonId: lesson.id,
        title: lesson.title,
        weekNumber: lesson.weekNumber,
        dayOfWeek: lesson.dayOfWeek,
        screens: toScreens(lesson.bodyText),
        alreadyConfirmed: false,
      };
    },

    async confirmRead(userId: string): Promise<boolean> {
      const result = await lessonLogs.confirmLatestDeliveredRead(userId);
      return result !== null;
    },
  };
}
