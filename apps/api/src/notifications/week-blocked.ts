import type { WhatsAppSender, SmsAdapter } from "@godai/channels";
import type { PrismaClient } from "@prisma/client";
import { RemediationService, resolveLessonPushChannel, type WeekBlockedEvent } from "@godai/gran";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";
import { enqueueNotification } from "./notification-outbox.js";
import { enqueueAndSendSms } from "./sms-outbox.js";
import { sendPendingWhatsApp } from "./whatsapp-outbox.js";

export const WEEK_BLOCKED_TEMPLATE_ID = "gran_quiz_blocked_remedial_v1" as const;
export const RETEST_UNLOCKED_TEMPLATE_ID = "gran_quiz_retest_unlocked_v1" as const;

export function buildWeekBlockedMessage(input: {
  fullName: string;
  weekNumber: number;
  recapLessonLabels?: string[];
}): string {
  const name = input.fullName.trim().split(/\s+/)[0] || "Learner";
  const lessons =
    input.recapLessonLabels && input.recapLessonLabels.length > 0
      ? input.recapLessonLabels.join(", ")
      : null;
  if (lessons) {
    return `Hi ${name}, Week ${input.weekNumber} quiz is blocked after 2 fails. Re-read: ${lessons}. Reply 1 after each lesson, then dial *384# for one retest.`;
  }
  return `Hi ${name}, Week ${input.weekNumber} quiz is blocked after 2 fails. Ask your field agent or dial *384# for help.`;
}

export function buildRetestUnlockedMessage(input: {
  fullName: string;
  weekNumber: number;
}): string {
  const name = input.fullName.trim().split(/\s+/)[0] || "Learner";
  return `Hi ${name}, Week ${input.weekNumber} retest unlocked (1 attempt). Dial *384# → Take Quiz.`;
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

export function retestUnlockedIdempotencyKey(
  userId: string,
  quizId: string,
  channel: "sms" | "whatsapp" | "sms-fallback"
): string {
  return `quiz-retest-unlocked:${userId}:${quizId}:${channel}`;
}

export type WeekBlockedNotifyOptions = {
  correlationId?: string;
  forceWhatsAppFail?: boolean;
  whatsappSender?: WhatsAppSender | null;
  recapLessonLabels?: string[];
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

async function sendLearnerMessage(
  prisma: PrismaClient,
  smsAdapter: SmsAdapter | null,
  allowlistPolicy: SmsAllowlistPolicy,
  input: {
    userId: string;
    msisdn: string;
    whatsappOptedIn: boolean;
    body: string;
    templateId: string;
    idempotencyKeySms: string;
    idempotencyKeyWa: string;
    idempotencyKeyFallback: string;
    correlationId: string;
  },
  options?: { forceWhatsAppFail?: boolean; whatsappSender?: WhatsAppSender | null }
): Promise<{
  channel: "whatsapp" | "sms";
  outboxId: string;
  smsFallbackOutboxId?: string;
}> {
  const channel = resolveLessonPushChannel(input.whatsappOptedIn);
  if (channel === "sms") {
    const outbox = await enqueueAndSendSms(
      prisma,
      smsAdapter,
      {
        msisdn: input.msisdn,
        body: input.body,
        templateId: input.templateId,
        idempotencyKey: input.idempotencyKeySms,
        correlationId: input.correlationId,
      },
      { allowlistPolicy }
    );
    return { channel, outboxId: outbox.outboxId };
  }

  const waOutbox = await enqueueNotification(prisma, {
    msisdn: input.msisdn,
    channel: "whatsapp",
    body: input.body,
    templateId: input.templateId,
    idempotencyKey: input.idempotencyKeyWa,
    correlationId: input.correlationId,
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
          msisdn: input.msisdn,
          body: input.body,
          templateId: input.templateId,
          idempotencyKey: input.idempotencyKeyFallback,
          correlationId: input.correlationId,
        },
        { allowlistPolicy }
      );
      smsFallbackOutboxId = smsOutbox.outboxId;
    }
  }

  return {
    channel,
    outboxId: waOutbox.outboxId,
    ...(smsFallbackOutboxId ? { smsFallbackOutboxId } : {}),
  };
}

/**
 * Notify learner that week quiz is blocked after 2 fails (S8-07 / TC-09 / S9-05 recap).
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
    recapLessonLabels: options?.recapLessonLabels,
  });
  const correlationId = options?.correlationId ?? event.quizId;

  const sent = await sendLearnerMessage(
    prisma,
    smsAdapter,
    allowlistPolicy,
    {
      userId: event.userId,
      msisdn: user.msisdn,
      whatsappOptedIn: user.whatsappOptedIn,
      body: message,
      templateId: WEEK_BLOCKED_TEMPLATE_ID,
      idempotencyKeySms: weekBlockedIdempotencyKey(
        event.userId,
        event.courseId,
        event.weekNumber,
        "sms"
      ),
      idempotencyKeyWa: weekBlockedIdempotencyKey(
        event.userId,
        event.courseId,
        event.weekNumber,
        "whatsapp"
      ),
      idempotencyKeyFallback: weekBlockedIdempotencyKey(
        event.userId,
        event.courseId,
        event.weekNumber,
        "sms-fallback"
      ),
      correlationId,
    },
    options
  );

  return {
    status: "sent",
    userId: event.userId,
    weekNumber: event.weekNumber,
    channel: sent.channel,
    outboxId: sent.outboxId,
    message,
    ...(sent.smsFallbackOutboxId ? { smsFallbackOutboxId: sent.smsFallbackOutboxId } : {}),
  };
}

export async function notifyRetestUnlocked(
  prisma: PrismaClient,
  smsAdapter: SmsAdapter | null,
  allowlistPolicy: SmsAllowlistPolicy,
  input: { userId: string; quizId: string; weekNumber: number },
  options?: { whatsappSender?: WhatsAppSender | null }
): Promise<WeekBlockedNotifyResult> {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { msisdn: true, fullName: true, whatsappOptedIn: true },
  });
  if (!user) {
    return {
      status: "skipped",
      reason: "not_found",
      userId: input.userId,
      weekNumber: input.weekNumber,
    };
  }

  const message = buildRetestUnlockedMessage({
    fullName: user.fullName,
    weekNumber: input.weekNumber,
  });

  const sent = await sendLearnerMessage(
    prisma,
    smsAdapter,
    allowlistPolicy,
    {
      userId: input.userId,
      msisdn: user.msisdn,
      whatsappOptedIn: user.whatsappOptedIn,
      body: message,
      templateId: RETEST_UNLOCKED_TEMPLATE_ID,
      idempotencyKeySms: retestUnlockedIdempotencyKey(input.userId, input.quizId, "sms"),
      idempotencyKeyWa: retestUnlockedIdempotencyKey(input.userId, input.quizId, "whatsapp"),
      idempotencyKeyFallback: retestUnlockedIdempotencyKey(
        input.userId,
        input.quizId,
        "sms-fallback"
      ),
      correlationId: input.quizId,
    },
    options
  );

  return {
    status: "sent",
    userId: input.userId,
    weekNumber: input.weekNumber,
    channel: sent.channel,
    outboxId: sent.outboxId,
    message,
    ...(sent.smsFallbackOutboxId ? { smsFallbackOutboxId: sent.smsFallbackOutboxId } : {}),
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
  const remediation = new RemediationService(prisma);
  return async (event: WeekBlockedEvent) => {
    const plan = await remediation.openFromWeekBlocked(event);
    const lessons = await remediation.listRecapLessons(plan);
    const recapLessonLabels = lessons.map((l) => `L${l.lessonNumber} ${l.title}`);
    await notifyWeekBlocked(prisma, deps?.smsAdapter ?? null, allowlistPolicy, event, {
      whatsappSender: deps?.whatsappSender ?? null,
      recapLessonLabels,
    });
  };
}
