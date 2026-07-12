import type { PrismaClient } from "@prisma/client";
import type { SmsAdapter } from "@godai/channels";
import {
  buildLessonDeliverySms,
  buildLessonDeliveryWhatsAppBody,
  LESSON_DELIVERY_TEMPLATE_ID,
  lessonDeliveryIdempotencyKey,
  resolveLessonPushChannel,
  type LessonDeliveryResult,
  type LessonDeliveryService,
} from "@godai/gran";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";
import { enqueueNotification } from "./notification-outbox.js";
import { enqueueAndSendSms } from "./sms-outbox.js";
import { sendPendingWhatsApp } from "./whatsapp-outbox.js";

export type LessonPushOptions = {
  respectWeekdaySchedule?: boolean;
  now?: Date;
  correlationId?: string;
  /** Test hook: force WA outbox flush to fail so SMS fallback runs. */
  forceWhatsAppFail?: boolean;
};

export type LessonPushResult = {
  delivery: LessonDeliveryResult;
  channel: "whatsapp" | "sms";
  outboxId?: string;
  smsFallbackOutboxId?: string;
};

/**
 * Deliver next lesson (S4-03) then enqueue WA or SMS (S4-04).
 * WhatsApp opt-in → WA template outbox; else SMS. WA failure → SMS fallback.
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
    return { delivery, channel, outboxId: outbox.outboxId };
  }

  const waBody = buildLessonDeliveryWhatsAppBody({
    weekNumber: lesson.weekNumber,
    dayOfWeek: lesson.dayOfWeek,
    title: lesson.title,
    bodyText: lesson.bodyText,
  });
  const waOutbox = await enqueueNotification(prisma, {
    msisdn: user.msisdn,
    channel: "whatsapp",
    body: waBody,
    templateId,
    idempotencyKey: lessonDeliveryIdempotencyKey(userId, lesson.id, "whatsapp"),
    correlationId: options?.correlationId,
  });

  let smsFallbackOutboxId: string | undefined;
  if (waOutbox.isNew) {
    const waStatus = await sendPendingWhatsApp(prisma, waOutbox.outboxId, {
      forceFail: options?.forceWhatsAppFail,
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

  return {
    delivery,
    channel,
    outboxId: waOutbox.outboxId,
    ...(smsFallbackOutboxId ? { smsFallbackOutboxId } : {}),
  };
}
