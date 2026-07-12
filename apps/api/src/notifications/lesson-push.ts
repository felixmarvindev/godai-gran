import type { PrismaClient } from "@prisma/client";
import type { MetaWhatsAppSender, SmsAdapter } from "@godai/channels";
import {
  buildLessonDeliverySms,
  buildLessonDeliveryTemplatePayload,
  LESSON_DELIVERY_TEMPLATE_ID,
  lessonDeliveryIdempotencyKey,
  resolveLessonPushChannel,
  serializeWhatsAppOutboxBody,
  type LessonDeliveryResult,
  type LessonDeliveryService,
} from "@godai/gran";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";
import { enqueueNotification } from "./notification-outbox.js";
import { enqueueAndSendSms } from "./sms-outbox.js";
import { sendPendingWhatsApp } from "./whatsapp-outbox.js";
import { notifyQuizUnlock, type QuizUnlockResult } from "./quiz-unlock.js";

export type LessonPushOptions = {
  respectWeekdaySchedule?: boolean;
  now?: Date;
  correlationId?: string;
  /** Test hook: force WA outbox flush to fail so SMS fallback runs. */
  forceWhatsAppFail?: boolean;
  /** Meta Cloud API sender (S4-08); null → dev log. */
  whatsappSender?: MetaWhatsAppSender | null;
  /** When false, skip quiz-unlock fan-out after Friday lesson (tests). Default true. */
  notifyQuizUnlockOnWeekComplete?: boolean;
};

export type LessonPushResult = {
  delivery: LessonDeliveryResult;
  channel: "whatsapp" | "sms";
  outboxId?: string;
  smsFallbackOutboxId?: string;
  quizUnlock?: QuizUnlockResult;
};

/**
 * Deliver next lesson (S4-03) then enqueue WA or SMS (S4-04/S4-08).
 * WhatsApp opt-in → WA template outbox; else SMS. WA failure → SMS fallback.
 * After day-5 (week complete) delivery, notifies quiz unlock (S5-04).
 */
export async function pushLessonToUser(
  prisma: PrismaClient,
  deliveryService: LessonDeliveryService,
  smsAdapter: SmsAdapter | null,
  allowlistPolicy: SmsAllowlistPolicy,
  userId: string,
  options?: LessonPushOptions
): Promise<LessonPushResult> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new Error("User not found");
  }

  const channel = resolveLessonPushChannel(user.whatsappOptedIn);
  const delivery = await deliveryService.deliverForUser(userId, {
    channel,
    respectWeekdaySchedule: options?.respectWeekdaySchedule,
    now: options?.now,
  });

  if (delivery.status === "skipped") {
    return { delivery, channel };
  }

  const { lesson } = delivery;
  const templateId = LESSON_DELIVERY_TEMPLATE_ID;

  let outboxId: string | undefined;
  let smsFallbackOutboxId: string | undefined;

  if (channel === "sms") {
    const body = buildLessonDeliverySms({
      fullName: user.fullName,
      weekNumber: lesson.weekNumber,
      dayOfWeek: lesson.dayOfWeek,
      title: lesson.title,
      bodyText: lesson.bodyText,
    });
    const outbox = await enqueueAndSendSms(
      prisma,
      smsAdapter,
      {
        msisdn: user.msisdn,
        body,
        templateId,
        idempotencyKey: lessonDeliveryIdempotencyKey(userId, lesson.id, "sms"),
        correlationId: options?.correlationId,
      },
      { allowlistPolicy }
    );
    outboxId = outbox.outboxId;
  } else {
    const templatePayload = buildLessonDeliveryTemplatePayload({
      fullName: user.fullName,
      weekNumber: lesson.weekNumber,
      dayOfWeek: lesson.dayOfWeek,
      title: lesson.title,
      bodyText: lesson.bodyText,
    });
    const waOutbox = await enqueueNotification(prisma, {
      msisdn: user.msisdn,
      channel: "whatsapp",
      body: serializeWhatsAppOutboxBody(templatePayload),
      templateId,
      idempotencyKey: lessonDeliveryIdempotencyKey(userId, lesson.id, "whatsapp"),
      correlationId: options?.correlationId,
    });
    outboxId = waOutbox.outboxId;

    if (waOutbox.isNew) {
      const waStatus = await sendPendingWhatsApp(prisma, waOutbox.outboxId, {
        forceFail: options?.forceWhatsAppFail,
        sender: options?.whatsappSender ?? null,
      });
      if (waStatus === "failed") {
        const smsBody = buildLessonDeliverySms({
          fullName: user.fullName,
          weekNumber: lesson.weekNumber,
          dayOfWeek: lesson.dayOfWeek,
          title: lesson.title,
          bodyText: lesson.bodyText,
        });
        const smsOutbox = await enqueueAndSendSms(
          prisma,
          smsAdapter,
          {
            msisdn: user.msisdn,
            body: smsBody,
            templateId,
            idempotencyKey: lessonDeliveryIdempotencyKey(userId, lesson.id, "sms-fallback"),
            correlationId: options?.correlationId,
          },
          { allowlistPolicy }
        );
        smsFallbackOutboxId = smsOutbox.outboxId;
      }
    }
  }

  let quizUnlock: QuizUnlockResult | undefined;
  if (options?.notifyQuizUnlockOnWeekComplete !== false && lesson.dayOfWeek === 5) {
    quizUnlock = await notifyQuizUnlock(
      prisma,
      smsAdapter,
      allowlistPolicy,
      {
        userId,
        courseId: lesson.courseId,
        weekNumber: lesson.weekNumber,
      },
      {
        correlationId: options?.correlationId,
        whatsappSender: options?.whatsappSender,
      }
    );
  }

  return {
    delivery,
    channel,
    outboxId,
    ...(smsFallbackOutboxId ? { smsFallbackOutboxId } : {}),
    ...(quizUnlock ? { quizUnlock } : {}),
  };
}
