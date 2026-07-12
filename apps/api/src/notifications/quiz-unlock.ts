import type { MetaWhatsAppSender, SmsAdapter } from "@godai/channels";
import type { PrismaClient } from "@prisma/client";
import {
  buildQuizUnlockSms,
  buildQuizUnlockTemplatePayload,
  QUIZ_LESSONS_PER_WEEK,
  QUIZ_UNLOCK_TEMPLATE_ID,
  quizUnlockIdempotencyKey,
  resolveLessonPushChannel,
  serializeWhatsAppOutboxBody,
} from "@godai/gran";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";
import { enqueueNotification } from "./notification-outbox.js";
import { enqueueAndSendSms } from "./sms-outbox.js";
import { sendPendingWhatsApp } from "./whatsapp-outbox.js";

export type QuizUnlockOptions = {
  correlationId?: string;
  forceWhatsAppFail?: boolean;
  whatsappSender?: MetaWhatsAppSender | null;
};

export type QuizUnlockResult =
  | {
      status: "skipped";
      reason: "not_found" | "not_unlocked" | "already_passed" | "paused";
    }
  | {
      status: "sent";
      channel: "whatsapp" | "sms";
      outboxId: string;
      smsFallbackOutboxId?: string;
    };

/**
 * Notify learner that week N quiz is unlocked (S5-04 / TC-06).
 * Idempotent per user+course+week via outbox keys `quiz-unlock:…`.
 */
export async function notifyQuizUnlock(
  prisma: PrismaClient,
  smsAdapter: SmsAdapter | null,
  allowlistPolicy: SmsAllowlistPolicy,
  input: { userId: string; courseId: string; weekNumber: number },
  options?: QuizUnlockOptions
): Promise<QuizUnlockResult> {
  const active = await prisma.enrolment.findFirst({
    where: { userId: input.userId, courseId: input.courseId, status: "active" },
  });
  if (!active) {
    return { status: "skipped", reason: "paused" };
  }

  const deliveredCount = await prisma.lessonLog.count({
    where: {
      userId: input.userId,
      deliveredAt: { not: null },
      lesson: { courseId: input.courseId, weekNumber: input.weekNumber },
    },
  });
  if (deliveredCount < QUIZ_LESSONS_PER_WEEK) {
    return { status: "skipped", reason: "not_unlocked" };
  }

  const quiz = await prisma.quiz.findUnique({
    where: {
      courseId_weekNumber: { courseId: input.courseId, weekNumber: input.weekNumber },
    },
  });
  if (quiz) {
    const passed = await prisma.quizAttempt.findFirst({
      where: { userId: input.userId, quizId: quiz.id, passed: true },
    });
    if (passed) {
      return { status: "skipped", reason: "already_passed" };
    }
  }

  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  const course = await prisma.course.findUnique({ where: { id: input.courseId } });
  if (!user || !course) {
    return { status: "skipped", reason: "not_found" };
  }

  const channel = resolveLessonPushChannel(user.whatsappOptedIn);
  const templateId = QUIZ_UNLOCK_TEMPLATE_ID;
  const copyInput = {
    fullName: user.fullName,
    weekNumber: input.weekNumber,
    courseTitle: course.title,
  };

  if (channel === "sms") {
    const outbox = await enqueueAndSendSms(
      prisma,
      smsAdapter,
      {
        msisdn: user.msisdn,
        body: buildQuizUnlockSms(copyInput),
        templateId,
        idempotencyKey: quizUnlockIdempotencyKey(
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

  const templatePayload = buildQuizUnlockTemplatePayload(copyInput);
  const waOutbox = await enqueueNotification(prisma, {
    msisdn: user.msisdn,
    channel: "whatsapp",
    body: serializeWhatsAppOutboxBody(templatePayload),
    templateId,
    idempotencyKey: quizUnlockIdempotencyKey(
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
          body: buildQuizUnlockSms(copyInput),
          templateId,
          idempotencyKey: quizUnlockIdempotencyKey(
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
