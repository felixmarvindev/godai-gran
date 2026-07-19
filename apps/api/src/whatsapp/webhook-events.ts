import type { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import {
  META_WHATSAPP_PROVIDER_ID,
  WASENDER_WHATSAPP_PROVIDER_ID,
  type InboundMessage,
} from "@godai/channels";

export async function ensureMetaWhatsAppProvider(prisma: PrismaClient): Promise<void> {
  await prisma.channelProvider.upsert({
    where: { id: META_WHATSAPP_PROVIDER_ID },
    create: {
      id: META_WHATSAPP_PROVIDER_ID,
      channelType: "whatsapp",
      vendor: "meta",
      priority: 2,
      region: "ke",
      webhookPath: "/v1/webhooks/whatsapp/meta",
      isActive: true,
    },
    update: {
      isActive: true,
      webhookPath: "/v1/webhooks/whatsapp/meta",
      priority: 2,
    },
  });
}

export async function ensureWasenderWhatsAppProvider(prisma: PrismaClient): Promise<void> {
  await prisma.channelProvider.upsert({
    where: { id: WASENDER_WHATSAPP_PROVIDER_ID },
    create: {
      id: WASENDER_WHATSAPP_PROVIDER_ID,
      channelType: "whatsapp",
      vendor: "wasender",
      priority: 1,
      region: "ke",
      webhookPath: "/v1/webhooks/whatsapp/wasender",
      isActive: true,
    },
    update: {
      isActive: true,
      webhookPath: "/v1/webhooks/whatsapp/wasender",
      priority: 1,
    },
  });
}

export type WebhookRecordResult = { isNew: true } | { isNew: false };

/**
 * Insert webhook_events row; unique idempotency_key → duplicate (isNew: false).
 */
export async function recordWhatsAppWebhookEvent(
  prisma: PrismaClient,
  message: InboundMessage,
  payload: unknown,
  providerId: string = META_WHATSAPP_PROVIDER_ID
): Promise<WebhookRecordResult> {
  const payloadHash = createHash("sha256").update(JSON.stringify(payload)).digest("hex");

  try {
    await prisma.webhookEvent.create({
      data: {
        providerId,
        idempotencyKey: message.providerEventId,
        eventType: "whatsapp.message",
        processedAt: new Date(),
        payloadHash,
      },
    });
    return { isNew: true };
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      return { isNew: false };
    }
    throw error;
  }
}

function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: string }).code === "P2002"
  );
}
