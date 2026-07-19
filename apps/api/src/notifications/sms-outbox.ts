import type { PrismaClient } from "@prisma/client";
import type { SmsAdapter } from "@godai/channels";
import { isSmsRecipientAllowed, type SmsAllowlistPolicy } from "./sms-allowlist.js";
import {
  enqueueNotification,
  type EnqueueNotificationInput,
  type EnqueueNotificationResult,
} from "./notification-outbox.js";
import { createDomainEventPublisher } from "../events/domain-event-publisher.js";

export type EnqueueSmsInput = Omit<EnqueueNotificationInput, "channel">;

export type EnqueueSmsResult = EnqueueNotificationResult;

export async function enqueueSmsNotification(
  prisma: PrismaClient,
  input: EnqueueSmsInput
): Promise<EnqueueSmsResult> {
  return enqueueNotification(prisma, { ...input, channel: "sms" });
}

export type SendPendingSmsOptions = {
  allowSkipWithoutAdapter?: boolean;
  allowlistPolicy?: SmsAllowlistPolicy;
};

/**
 * Send a pending outbox row via SmsAdapter (inline Sprint-3 worker).
 * When adapter is null (no credentials), logs and marks sent in non-production.
 * When allowlistPolicy blocks the MSISDN, skips live provider send (no spam).
 */
export async function sendPendingSms(
  prisma: PrismaClient,
  outboxId: string,
  adapter: SmsAdapter | null,
  options?: SendPendingSmsOptions
): Promise<void> {
  const row = await prisma.notificationOutbox.findUnique({ where: { id: outboxId } });
  if (!row || row.status !== "pending") {
    return;
  }

  await prisma.notificationOutbox.update({
    where: { id: outboxId },
    data: { attempts: { increment: 1 } },
  });

  const policy = options?.allowlistPolicy;
  if (policy && !isSmsRecipientAllowed(row.msisdn, policy)) {
    console.info(
      JSON.stringify({
        level: "info",
        message: "SMS suppressed (recipient not on SMS_ALLOWLIST)",
        outboxId,
        msisdn: row.msisdn,
        templateId: row.templateId,
        nodeEnv: policy.nodeEnv,
      })
    );
    await prisma.notificationOutbox.update({
      where: { id: outboxId },
      data: { status: "sent" },
    });
    await createDomainEventPublisher(prisma).messageDelivered(
      {
        outboxId,
        msisdn: row.msisdn,
        channel: "sms",
        providerMessageId: "suppressed-allowlist",
      },
      { correlationId: row.correlationId ?? undefined }
    );
    return;
  }

  if (!adapter) {
    if (options?.allowSkipWithoutAdapter !== false) {
      console.info(
        JSON.stringify({
          level: "info",
          message: "SMS skipped (no adapter configured)",
          outboxId,
          msisdn: row.msisdn,
          templateId: row.templateId,
        })
      );
      await prisma.notificationOutbox.update({
        where: { id: outboxId },
        data: { status: "sent" },
      });
      await createDomainEventPublisher(prisma).messageDelivered(
        {
          outboxId,
          msisdn: row.msisdn,
          channel: "sms",
          providerMessageId: "dev-skip",
        },
        { correlationId: row.correlationId ?? undefined }
      );
      return;
    }
    throw new Error("SMS adapter not configured");
  }

  try {
    const result = await adapter.send({
      toMsisdn: row.msisdn,
      body: row.body,
      uniqueId: row.idempotencyKey,
    });
    await prisma.notificationOutbox.update({
      where: { id: outboxId },
      data: { status: "sent" },
    });
    await createDomainEventPublisher(prisma).messageDelivered(
      {
        outboxId,
        msisdn: row.msisdn,
        channel: "sms",
        providerMessageId: result.providerMessageId,
      },
      { correlationId: row.correlationId ?? undefined }
    );
    console.info(
      JSON.stringify({
        level: "info",
        message: "SMS sent",
        outboxId,
        msisdn: row.msisdn,
        templateId: row.templateId,
        providerMessageId: result.providerMessageId,
      })
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown SMS error";
    await prisma.notificationOutbox.update({
      where: { id: outboxId },
      data: { status: "failed" },
    });
    await prisma.notificationDlq.create({
      data: { outboxId, error: message },
    });
    console.error(
      JSON.stringify({
        level: "error",
        message: "SMS send failed",
        outboxId,
        msisdn: row.msisdn,
        error: message,
      })
    );
  }
}

/** Enqueue then immediately attempt send (Sprint 3 minimal worker). */
export async function enqueueAndSendSms(
  prisma: PrismaClient,
  adapter: SmsAdapter | null,
  input: EnqueueSmsInput,
  options?: SendPendingSmsOptions
): Promise<EnqueueSmsResult> {
  const result = await enqueueSmsNotification(prisma, input);
  if (result.isNew) {
    await sendPendingSms(prisma, result.outboxId, adapter, options);
  }
  return result;
}
