import type { MetaWhatsAppSender, SmsAdapter } from "@godai/channels";
import type { PrismaClient } from "@prisma/client";
import {
  buildLessonReminderSms,
  buildLessonReminderTemplatePayload,
  LESSON_REMINDER_TEMPLATE_ID,
  lessonReminderIdempotencyKey,
  resolveLessonPushChannel,
  serializeWhatsAppOutboxBody,
} from "@godai/gran";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";
import { enqueueNotification } from "./notification-outbox.js";
import { enqueueAndSendSms } from "./sms-outbox.js";
import { sendPendingWhatsApp } from "./whatsapp-outbox.js";

export type LessonReminderOptions = {
  correlationId?: string;
  forceWhatsAppFail?: boolean;
  whatsappSender?: MetaWhatsAppSender | null;
};

export type LessonReminderResult =
  | { status: "skipped"; reason: "not_found" | "not_delivered" | "already_confirmed" | "paused" }
  | {
      status: "sent";
      channel: "whatsapp" | "sms";
      outboxId: string;
      smsFallbackOutboxId?: string;
    };

/**
 * Send 3-day unconfirmed lesson reminder (S4-10). Does not advance progress.
 * Once-per-lesson via outbox idempotency keys `reminder:…`.
 */
export async function remindLessonToUser(
  prisma: PrismaClient,
  smsAdapter: SmsAdapter | null,
  allowlistPolicy: SmsAllowlistPolicy,
  lessonLogId: string,
  options?: LessonReminderOptions
): Promise<LessonReminderResult> {
  const log = await prisma.lessonLog.findUnique({ where: { id: lessonLogId } });
  if (!log) {
    return { status: "skipped", reason: "not_found" };
  }
  if (!log.deliveredAt) {
    return { status: "skipped", reason: "not_delivered" };
  }
  if (log.readConfirmedAt) {
    return { status: "skipped", reason: "already_confirmed" };
  }

  const active = await prisma.enrolment.findFirst({
    where: { userId: log.userId, status: "active" },
  });
  if (!active) {
    return { status: "skipped", reason: "paused" };
  }

  const user = await prisma.user.findUnique({ where: { id: log.userId } });
  const lesson = await prisma.lesson.findUnique({ where: { id: log.lessonId } });
  if (!user || !lesson) {
    return { status: "skipped", reason: "not_found" };
  }

  const channel = resolveLessonPushChannel(user.whatsappOptedIn);
  const templateId = LESSON_REMINDER_TEMPLATE_ID;

  if (channel === "sms") {
    const body = buildLessonReminderSms({
      fullName: user.fullName,
      weekNumber: lesson.weekNumber,
      dayOfWeek: lesson.dayOfWeek,
      title: lesson.title,
    });
    const outbox = await enqueueAndSendSms(
      prisma,
      smsAdapter,
      {
        msisdn: user.msisdn,
        body,
        templateId,
        idempotencyKey: lessonReminderIdempotencyKey(user.id, lesson.id, "sms"),
        correlationId: options?.correlationId,
      },
      { allowlistPolicy }
    );
    return { status: "sent", channel, outboxId: outbox.outboxId };
  }

  const templatePayload = buildLessonReminderTemplatePayload({
    fullName: user.fullName,
    weekNumber: lesson.weekNumber,
    dayOfWeek: lesson.dayOfWeek,
    title: lesson.title,
  });
  const waOutbox = await enqueueNotification(prisma, {
    msisdn: user.msisdn,
    channel: "whatsapp",
    body: serializeWhatsAppOutboxBody(templatePayload),
    templateId,
    idempotencyKey: lessonReminderIdempotencyKey(user.id, lesson.id, "whatsapp"),
    correlationId: options?.correlationId,
  });

  let smsFallbackOutboxId: string | undefined;
  if (waOutbox.isNew) {
    const waStatus = await sendPendingWhatsApp(prisma, waOutbox.outboxId, {
      forceFail: options?.forceWhatsAppFail,
      sender: options?.whatsappSender ?? null,
    });
    if (waStatus === "failed") {
      const smsBody = buildLessonReminderSms({
        fullName: user.fullName,
        weekNumber: lesson.weekNumber,
        dayOfWeek: lesson.dayOfWeek,
        title: lesson.title,
      });
      const smsOutbox = await enqueueAndSendSms(
        prisma,
        smsAdapter,
        {
          msisdn: user.msisdn,
          body: smsBody,
          templateId,
          idempotencyKey: lessonReminderIdempotencyKey(user.id, lesson.id, "sms-fallback"),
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
