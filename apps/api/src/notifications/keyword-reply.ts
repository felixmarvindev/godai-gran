import type { PrismaClient } from "@prisma/client";
import type { WhatsAppSender } from "@godai/channels";
import { enqueueNotification } from "./notification-outbox.js";
import { sendPendingWhatsApp } from "./whatsapp-outbox.js";

export const KEYWORD_REPLY_TEMPLATE_ID = "gran_keyword_reply_v1" as const;

/** Idempotent key for inbound keyword free-form replies (S8-06). */
export function keywordReplyIdempotencyKey(providerEventId: string, action: string): string {
  return `wa-keyword:${providerEventId}:${action}`;
}

export type KeywordReplyDispatchResult = {
  outboxId: string;
  status: "sent" | "failed" | "skipped" | "duplicate";
};

/**
 * Enqueue a keyword reply on the WhatsApp outbox, then flush immediately.
 * Without a sender configured, flush still marks sent via dev log (parity with other WA outbox).
 */
export async function enqueueAndSendKeywordReply(input: {
  prisma: PrismaClient;
  whatsappSender?: WhatsAppSender | null;
  msisdn: string;
  reply: string;
  action: string;
  providerEventId: string;
  correlationId: string;
}): Promise<KeywordReplyDispatchResult | null> {
  const text = input.reply.trim();
  if (!text) {
    return null;
  }

  const enqueued = await enqueueNotification(input.prisma, {
    msisdn: input.msisdn,
    channel: "whatsapp",
    body: text,
    templateId: KEYWORD_REPLY_TEMPLATE_ID,
    idempotencyKey: keywordReplyIdempotencyKey(input.providerEventId, input.action),
    correlationId: input.correlationId,
  });

  if (!enqueued.isNew) {
    return { outboxId: enqueued.outboxId, status: "duplicate" };
  }

  const status = await sendPendingWhatsApp(input.prisma, enqueued.outboxId, {
    sender: input.whatsappSender ?? null,
  });

  return { outboxId: enqueued.outboxId, status };
}
