import type { PrismaClient } from "@prisma/client";
import type { SmsAdapter, WhatsAppSender } from "@godai/channels";
import {
  chunkLessonForUssd,
  EnrolmentRepository,
  LessonLogRepository,
  LessonRepository,
  RemediationService,
} from "@godai/gran";
import {
  ussdLessonBodyCharBudget,
  type UssdLessonPort,
  type UssdTodaysLesson,
} from "@godai/channels";
import type { DomainEventPublisher } from "../events/domain-event-publisher.js";
import { emitLessonCompletedFromLog } from "../events/emit-lesson-completed.js";
import type { SmsAllowlistPolicy } from "../notifications/sms-allowlist.js";
import { notifyRetestUnlocked } from "../notifications/week-blocked.js";

/**
 * Always re-chunk from bodyText against the real USSD page budget.
 * DB ussd_screens were often chunked at 182 without reserving header/nav space.
 */
function toScreens(bodyText: string): string[] {
  const budget = ussdLessonBodyCharBudget(5);
  const raw = chunkLessonForUssd(bodyText, budget, 5);
  return raw.length > 0 ? raw : ["No lesson text."];
}

export type CreateUssdLessonPortOptions = {
  domainEvents?: DomainEventPublisher;
  smsAdapter?: SmsAdapter | null;
  allowlistPolicy?: SmsAllowlistPolicy;
  whatsappSender?: WhatsAppSender | null;
};

export function createUssdLessonPort(
  prisma: PrismaClient,
  options?: CreateUssdLessonPortOptions
): UssdLessonPort {
  const lessonLogs = new LessonLogRepository(prisma);
  const lessons = new LessonRepository(prisma);
  const enrolments = new EnrolmentRepository(prisma);
  const remediation = new RemediationService(prisma);
  const domainEvents = options?.domainEvents;
  const allowlistPolicy = options?.allowlistPolicy ?? {
    nodeEnv: process.env.NODE_ENV ?? "development",
    allowlist: [],
  };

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
      const before = await lessonLogs.findLatestDelivered(userId);
      const alreadyConfirmed = before?.readConfirmedAt != null;
      const result = await lessonLogs.confirmLatestDeliveredRead(userId);
      if (result && !alreadyConfirmed && domainEvents) {
        await emitLessonCompletedFromLog(prisma, domainEvents, {
          userId,
          lessonLogId: result.lessonLogId,
        });
      }
      if (result && !alreadyConfirmed) {
        const recap = await remediation.recordRecapConfirm(userId, result.lessonId);
        if (recap?.unlocked) {
          await notifyRetestUnlocked(
            prisma,
            options?.smsAdapter ?? null,
            allowlistPolicy,
            {
              userId,
              quizId: recap.plan.quizId,
              weekNumber: recap.plan.weekNumber,
            },
            { whatsappSender: options?.whatsappSender ?? null }
          );
        }
      }
      return result !== null;
    },
  };
}
