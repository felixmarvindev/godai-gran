import type { WhatsAppSender, SmsAdapter } from "@godai/channels";
import type { PrismaClient } from "@prisma/client";
import {
  buildReengagementMessage,
  buildReengagementTemplatePayload,
  REENGAGEMENT_TEMPLATE_ID,
  reengagementIdempotencyKey,
  resolveLessonPushChannel,
  serializeWhatsAppOutboxBody,
  type ReengagementTarget,
} from "@godai/gran";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";
import { enqueueNotification } from "./notification-outbox.js";
import { enqueueAndSendSms } from "./sms-outbox.js";
import { sendPendingWhatsApp } from "./whatsapp-outbox.js";

export type ReengageOptions = {
  correlationId?: string;
  forceWhatsAppFail?: boolean;
  whatsappSender?: WhatsAppSender | null;
};

export type ReengageResult =
  | { status: "skipped"; reason: "paused_or_inactive_user"; userId: string }
  | {
      status: "sent";
      userId: string;
      enrolmentId: string;
      channel: "whatsapp" | "sms";
      outboxId: string;
      episodeKey: string;
      smsFallbackOutboxId?: string;
    };

/**
 * Send gran_reengagement_v1 once per inactivity episode (S9-03 / FR-08).
 */
export async function reengageLearner(
  prisma: PrismaClient,
  smsAdapter: SmsAdapter | null,
  allowlistPolicy: SmsAllowlistPolicy,
  target: ReengagementTarget,
  options?: ReengageOptions
): Promise<ReengageResult> {
  const enrolment = await prisma.enrolment.findUnique({
    where: { id: target.enrolmentId },
    select: { status: true },
  });
  if (!enrolment || enrolment.status !== "active") {
    return { status: "skipped", reason: "paused_or_inactive_user", userId: target.userId };
  }

  const user = await prisma.user.findUnique({
    where: { id: target.userId },
    select: { status: true, whatsappOptedIn: true, msisdn: true, fullName: true },
  });
  if (!user || user.status !== "active") {
    return { status: "skipped", reason: "paused_or_inactive_user", userId: target.userId };
  }

  const channel = resolveLessonPushChannel(user.whatsappOptedIn);
  const message = buildReengagementMessage({
    fullName: user.fullName,
    courseName: target.courseName,
    weekNumber: target.weekNumber,
    lessonsRemaining: target.lessonsRemaining,
  });
  const correlationId =
    options?.correlationId ?? `reengagement:${target.enrolmentId}:${target.episodeKey}`;

  if (channel === "sms") {
    const outbox = await enqueueAndSendSms(
      prisma,
      smsAdapter,
      {
        msisdn: user.msisdn,
        body: message,
        templateId: REENGAGEMENT_TEMPLATE_ID,
        idempotencyKey: reengagementIdempotencyKey(
          target.userId,
          target.enrolmentId,
          target.episodeKey,
          "sms"
        ),
        correlationId,
      },
      { allowlistPolicy }
    );
    return {
      status: "sent",
      userId: target.userId,
      enrolmentId: target.enrolmentId,
      channel,
      outboxId: outbox.outboxId,
      episodeKey: target.episodeKey,
    };
  }

  const templatePayload = buildReengagementTemplatePayload({
    fullName: user.fullName,
    courseName: target.courseName,
    weekNumber: target.weekNumber,
    lessonsRemaining: target.lessonsRemaining,
  });
  const waOutbox = await enqueueNotification(prisma, {
    msisdn: user.msisdn,
    channel: "whatsapp",
    body: serializeWhatsAppOutboxBody(templatePayload),
    templateId: REENGAGEMENT_TEMPLATE_ID,
    idempotencyKey: reengagementIdempotencyKey(
      target.userId,
      target.enrolmentId,
      target.episodeKey,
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
          templateId: REENGAGEMENT_TEMPLATE_ID,
          idempotencyKey: reengagementIdempotencyKey(
            target.userId,
            target.enrolmentId,
            target.episodeKey,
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
    userId: target.userId,
    enrolmentId: target.enrolmentId,
    channel,
    outboxId: waOutbox.outboxId,
    episodeKey: target.episodeKey,
    ...(smsFallbackOutboxId ? { smsFallbackOutboxId } : {}),
  };
}
