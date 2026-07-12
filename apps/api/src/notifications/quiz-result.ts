import type { MetaWhatsAppSender, SmsAdapter } from "@godai/channels";
import type { PrismaClient } from "@prisma/client";
import {
  buildQuizResultFailSms,
  buildQuizResultFailTemplatePayload,
  buildQuizResultPassSms,
  buildQuizResultPassTemplatePayload,
  QUIZ_RESULT_FAIL_TEMPLATE_ID,
  QUIZ_RESULT_PASS_TEMPLATE_ID,
  quizResultIdempotencyKey,
  resolveLessonPushChannel,
  serializeWhatsAppOutboxBody,
} from "@godai/gran";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";
import { enqueueNotification } from "./notification-outbox.js";
import { enqueueAndSendSms } from "./sms-outbox.js";
import { sendPendingWhatsApp } from "./whatsapp-outbox.js";

export type QuizResultNotifyOptions = {
  correlationId?: string;
  forceWhatsAppFail?: boolean;
  whatsappSender?: MetaWhatsAppSender | null;
};

export type QuizResultNotifyResult =
  | { status: "skipped"; reason: "not_found" }
  | {
      status: "sent";
      channel: "whatsapp" | "sms";
      outboxId: string;
      smsFallbackOutboxId?: string;
      templateId: string;
    };

/**
 * Send pass/fail quiz result templates (S5-05 / WA-10/11).
 * Idempotent per user+quiz+attempt via outbox keys `quiz-result:…`.
 */
export async function notifyQuizResult(
  prisma: PrismaClient,
  smsAdapter: SmsAdapter | null,
  allowlistPolicy: SmsAllowlistPolicy,
  input: {
    userId: string;
    quizId: string;
    weekNumber: number;
    score: number;
    passed: boolean;
    attemptNumber: number;
    attemptsRemaining: number;
  },
  options?: QuizResultNotifyOptions
): Promise<QuizResultNotifyResult> {
  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user) {
    return { status: "skipped", reason: "not_found" };
  }

  const channel = resolveLessonPushChannel(user.whatsappOptedIn);
  const templateId = input.passed ? QUIZ_RESULT_PASS_TEMPLATE_ID : QUIZ_RESULT_FAIL_TEMPLATE_ID;

  const smsBody = input.passed
    ? buildQuizResultPassSms({
        fullName: user.fullName,
        weekNumber: input.weekNumber,
        score: input.score,
        nextWeek: input.weekNumber + 1,
      })
    : buildQuizResultFailSms({
        fullName: user.fullName,
        weekNumber: input.weekNumber,
        score: input.score,
        attemptsRemaining: input.attemptsRemaining,
      });

  if (channel === "sms") {
    const outbox = await enqueueAndSendSms(
      prisma,
      smsAdapter,
      {
        msisdn: user.msisdn,
        body: smsBody,
        templateId,
        idempotencyKey: quizResultIdempotencyKey(
          input.userId,
          input.quizId,
          input.attemptNumber,
          "sms"
        ),
        correlationId: options?.correlationId,
      },
      { allowlistPolicy }
    );
    return { status: "sent", channel, outboxId: outbox.outboxId, templateId };
  }

  const templatePayload = input.passed
    ? buildQuizResultPassTemplatePayload({
        fullName: user.fullName,
        weekNumber: input.weekNumber,
        score: input.score,
        nextWeek: input.weekNumber + 1,
      })
    : buildQuizResultFailTemplatePayload({
        fullName: user.fullName,
        weekNumber: input.weekNumber,
        score: input.score,
        attemptsRemaining: input.attemptsRemaining,
      });

  const waOutbox = await enqueueNotification(prisma, {
    msisdn: user.msisdn,
    channel: "whatsapp",
    body: serializeWhatsAppOutboxBody(templatePayload),
    templateId,
    idempotencyKey: quizResultIdempotencyKey(
      input.userId,
      input.quizId,
      input.attemptNumber,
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
          body: smsBody,
          templateId,
          idempotencyKey: quizResultIdempotencyKey(
            input.userId,
            input.quizId,
            input.attemptNumber,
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
    templateId,
    ...(smsFallbackOutboxId ? { smsFallbackOutboxId } : {}),
  };
}
