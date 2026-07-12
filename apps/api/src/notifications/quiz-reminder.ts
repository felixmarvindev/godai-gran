import type { MetaWhatsAppSender, SmsAdapter } from "@godai/channels";
import type { PrismaClient } from "@prisma/client";
import {
  buildQuizReminderSms,
  buildQuizReminderTemplatePayload,
  EnrolmentRepository,
  LessonLogRepository,
  listEligibleQuizReminderTargets,
  QUIZ_MAX_ATTEMPTS,
  QUIZ_REMINDER_TEMPLATE_ID,
  QuizAttemptRepository,
  QuizRepository,
  QuizService,
  quizReminderIdempotencyKey,
  resolveLessonPushChannel,
  serializeWhatsAppOutboxBody,
} from "@godai/gran";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";
import { enqueueNotification } from "./notification-outbox.js";
import { enqueueAndSendSms } from "./sms-outbox.js";
import { sendPendingWhatsApp } from "./whatsapp-outbox.js";

export type QuizReminderOptions = {
  correlationId?: string;
  forceWhatsAppFail?: boolean;
  whatsappSender?: MetaWhatsAppSender | null;
};

export type QuizReminderResult =
  | {
      status: "skipped";
      reason:
        "not_found" | "paused" | "not_unlocked" | "already_passed" | "max_attempts" | "blocked";
    }
  | {
      status: "sent";
      channel: "whatsapp" | "sms";
      outboxId: string;
      smsFallbackOutboxId?: string;
    };

/**
 * Send 3-day unlocked-but-not-passed quiz reminder (S5-09).
 * Once-per-user/course/week via outbox idempotency keys `quiz-reminder:…`.
 */
export async function remindQuizToUser(
  prisma: PrismaClient,
  smsAdapter: SmsAdapter | null,
  allowlistPolicy: SmsAllowlistPolicy,
  input: { userId: string; courseId: string; weekNumber: number },
  options?: QuizReminderOptions
): Promise<QuizReminderResult> {
  const active = await prisma.enrolment.findFirst({
    where: { userId: input.userId, courseId: input.courseId, status: "active" },
  });
  if (!active) {
    return { status: "skipped", reason: "paused" };
  }

  const quizzes = new QuizRepository(prisma);
  const attempts = new QuizAttemptRepository(prisma);
  const enrolments = new EnrolmentRepository(prisma);
  const lessonLogs = new LessonLogRepository(prisma);
  const service = new QuizService(quizzes, attempts, enrolments, lessonLogs);
  const status = await service.getUnlockStatus(input.userId, input.courseId, input.weekNumber);

  if (!status.unlocked || !status.quiz) {
    return { status: "skipped", reason: "not_unlocked" };
  }
  if (status.alreadyPassed) {
    return { status: "skipped", reason: "already_passed" };
  }
  if (status.blocked || status.attemptCount >= QUIZ_MAX_ATTEMPTS) {
    return { status: "skipped", reason: status.blocked ? "blocked" : "max_attempts" };
  }

  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user) {
    return { status: "skipped", reason: "not_found" };
  }

  const channel = resolveLessonPushChannel(user.whatsappOptedIn);
  const templateId = QUIZ_REMINDER_TEMPLATE_ID;
  const copyInput = { fullName: user.fullName, weekNumber: input.weekNumber };

  if (channel === "sms") {
    const outbox = await enqueueAndSendSms(
      prisma,
      smsAdapter,
      {
        msisdn: user.msisdn,
        body: buildQuizReminderSms(copyInput),
        templateId,
        idempotencyKey: quizReminderIdempotencyKey(
          input.userId,
          input.courseId,
          input.weekNumber,
          "sms"
        ),
        correlationId: options?.correlationId,
      },
      { allowlistPolicy }
    );
    return { status: "sent", channel, outboxId: outbox.outboxId };
  }

  const templatePayload = buildQuizReminderTemplatePayload(copyInput);
  const waOutbox = await enqueueNotification(prisma, {
    msisdn: user.msisdn,
    channel: "whatsapp",
    body: serializeWhatsAppOutboxBody(templatePayload),
    templateId,
    idempotencyKey: quizReminderIdempotencyKey(
      input.userId,
      input.courseId,
      input.weekNumber,
      "whatsapp"
    ),
    correlationId: options?.correlationId,
  });

  let smsFallbackOutboxId: string | undefined;
  if (waOutbox.isNew) {
    const waStatus = await sendPendingWhatsApp(prisma, waOutbox.outboxId, {
      forceFail: options?.forceWhatsAppFail,
      sender: options?.whatsappSender ?? null,
    });
    if (waStatus === "failed") {
      const smsOutbox = await enqueueAndSendSms(
        prisma,
        smsAdapter,
        {
          msisdn: user.msisdn,
          body: buildQuizReminderSms(copyInput),
          templateId,
          idempotencyKey: quizReminderIdempotencyKey(
            input.userId,
            input.courseId,
            input.weekNumber,
            "sms-fallback"
          ),
          correlationId: options?.correlationId,
        },
        { allowlistPolicy }
      );
      smsFallbackOutboxId = smsOutbox.outboxId;
    }
  }

  return {
    status: "sent",
    channel,
    outboxId: waOutbox.outboxId,
    ...(smsFallbackOutboxId ? { smsFallbackOutboxId } : {}),
  };
}

/** Adapter for scheduler scan worker. */
export function createListEligibleQuizReminders(prisma: PrismaClient) {
  const quizzes = new QuizRepository(prisma);
  const attempts = new QuizAttemptRepository(prisma);
  const enrolments = new EnrolmentRepository(prisma);
  const lessonLogs = new LessonLogRepository(prisma);
  const service = new QuizService(quizzes, attempts, enrolments, lessonLogs);

  return async (cutoff: Date) => {
    const targets = await listEligibleQuizReminderTargets(prisma, service, cutoff);
    return targets.map(({ userId, courseId, weekNumber }) => ({
      userId,
      courseId,
      weekNumber,
    }));
  };
}
