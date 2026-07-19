import type { WhatsAppSender, SmsAdapter } from "@godai/channels";
import type { PrismaClient } from "@prisma/client";
import type { WeekBlockedEvent } from "@godai/gran";
import { resolveLessonPushChannel } from "@godai/gran";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";
import { enqueueNotification } from "./notification-outbox.js";
import { enqueueAndSendSms } from "./sms-outbox.js";
import { sendPendingWhatsApp } from "./whatsapp-outbox.js";

export const WEEK_BLOCKED_TEMPLATE_ID = "gran_quiz_blocked_remedial_v1" as const;

export function buildWeekBlockedMessage(input: { fullName: string; weekNumber: number }): string {
  const name = input.fullName.trim().split(/\s+/)[0] || "Learner";
  return `Hi ${name}, Week ${input.weekNumber} quiz is blocked after 2 fails. Ask your field agent or dial *384# for help.`;
}

/** @deprecated Use buildWeekBlockedMessage */
export const buildWeekBlockedStubMessage = buildWeekBlockedMessage;

export function weekBlockedIdempotencyKey(
  userId: string,
  courseId: string,
  weekNumber: number,
  channel: "sms" | "whatsapp" | "sms-fallback"
): string {
  return `quiz-blocked:${userId}:${courseId}:${weekNumber}:${channel}`;
}

export type WeekBlockedNotifyOptions = {
  correlationId?: string;
  forceWhatsAppFail?: boolean;
  whatsappSender?: WhatsAppSender | null;
};

export type WeekBlockedNotifyResult =
  | { status: "skipped"; reason: "not_found"; userId: string; weekNumber: number }
  | {
      status: "sent";
      userId: string;
      weekNumber: number;
      channel: "whatsapp" | "sms";
      outboxId: string;
      message: string;
      smsFallbackOutboxId?: string;
    };

/**
 * Notify learner that week quiz is blocked after 2 fails (S8-07 / TC-09).
 * Routes WA vs SMS via resolveLessonPushChannel; flushes outbox immediately.
 */
export async function notifyWeekBlocked(
  prisma: PrismaClient,
  smsAdapter: SmsAdapter | null,
  allowlistPolicy: SmsAllowlistPolicy,
  event: WeekBlockedEvent,
  options?: WeekBlockedNotifyOptions
): Promise<WeekBlockedNotifyResult> {
  const user = await prisma.user.findUnique({
    where: { id: event.userId },
    select: { msisdn: true, fullName: true, whatsappOptedIn: true },
  });
  if (!user) {
    return {
      status: "skipped",
      reason: "not_found",
      userId: event.userId,
      weekNumber: event.weekNumber,
    };
  }

  const message = buildWeekBlockedMessage({
    fullName: user.fullName,
    weekNumber: event.weekNumber,
  });
  const channel = resolveLessonPushChannel(user.whatsappOptedIn);
  const correlationId = options?.correlationId ?? event.quizId;

  if (channel === "sms") {
    const outbox = await enqueueAndSendSms(
      prisma,
      smsAdapter,
      {
        msisdn: user.msisdn,
        body: message,
        templateId: WEEK_BLOCKED_TEMPLATE_ID,
        idempotencyKey: weekBlockedIdempotencyKey(
          event.userId,
          event.courseId,
          event.weekNumber,
          "sms"
        ),
        correlationId,
      },
      { allowlistPolicy }
    );
    return {
      status: "sent",
      userId: event.userId,
      weekNumber: event.weekNumber,
      channel,
      outboxId: outbox.outboxId,
      message,
    };
  }

  const waOutbox = await enqueueNotification(prisma, {
    msisdn: user.msisdn,
    channel: "whatsapp",
    body: message,
    templateId: WEEK_BLOCKED_TEMPLATE_ID,
    idempotencyKey: weekBlockedIdempotencyKey(
      event.userId,
      event.courseId,
      event.weekNumber,
      "whatsapp"
    ),
    correlationId,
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
          body: message,
          templateId: WEEK_BLOCKED_TEMPLATE_ID,
          idempotencyKey: weekBlockedIdempotencyKey(
            event.userId,
            event.courseId,
            event.weekNumber,
            "sms-fallback"
          ),
          correlationId,
        },
        { allowlistPolicy }
      );
      smsFallbackOutboxId = smsOutbox.outboxId;
    }
  }

  return {
    status: "sent",
    userId: event.userId,
    weekNumber: event.weekNumber,
    channel,
    outboxId: waOutbox.outboxId,
    message,
    ...(smsFallbackOutboxId ? { smsFallbackOutboxId } : {}),
  };
}

/** @deprecated Use notifyWeekBlocked */
export async function notifyWeekBlockedStub(
  prisma: PrismaClient,
  event: WeekBlockedEvent
): Promise<WeekBlockedNotifyResult> {
  return notifyWeekBlocked(
    prisma,
    null,
    { nodeEnv: process.env.NODE_ENV ?? "development", allowlist: [] },
    event
  );
}

export type OnWeekBlockedHandlerDeps = {
  smsAdapter?: SmsAdapter | null;
  allowlistPolicy?: SmsAllowlistPolicy;
  whatsappSender?: WhatsAppSender | null;
};

export function createOnWeekBlockedHandler(prisma: PrismaClient, deps?: OnWeekBlockedHandlerDeps) {
  const allowlistPolicy = deps?.allowlistPolicy ?? {
    nodeEnv: process.env.NODE_ENV ?? "development",
    allowlist: [],
  };
  return async (event: WeekBlockedEvent) => {
    await notifyWeekBlocked(prisma, deps?.smsAdapter ?? null, allowlistPolicy, event, {
      whatsappSender: deps?.whatsappSender ?? null,
    });
  };
}
