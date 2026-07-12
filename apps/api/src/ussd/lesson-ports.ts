import type { PrismaClient } from "@prisma/client";
import {
  chunkLessonForUssd,
  EnrolmentRepository,
  LessonLogRepository,
  LessonRepository,
} from "@godai/gran";
import type { UssdLessonPort, UssdTodaysLesson } from "@godai/channels";

/** Body budget so formatted page (header + nav) stays ≤182. */
const USSD_LESSON_BODY_CHARS = 140;

function toScreens(bodyText: string, ussdScreens: string[] | null): string[] {
  const fromDb = ussdScreens?.filter((s) => s.trim().length > 0) ?? [];
  const raw =
    fromDb.length > 0
      ? fromDb.slice(0, 5)
      : chunkLessonForUssd(bodyText, USSD_LESSON_BODY_CHARS, 5);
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
          screens: toScreens(lesson.bodyText, lesson.ussdScreens),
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
        screens: toScreens(lesson.bodyText, lesson.ussdScreens),
        alreadyConfirmed: false,
      };
    },

    async confirmRead(userId: string): Promise<boolean> {
      const result = await lessonLogs.confirmLatestDeliveredRead(userId);
      return result !== null;
    },
  };
}
