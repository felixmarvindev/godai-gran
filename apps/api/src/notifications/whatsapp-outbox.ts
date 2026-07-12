import type { PrismaClient } from "@prisma/client";
import type { MetaWhatsAppSender } from "@godai/channels";
import { parseWhatsAppOutboxBody } from "@godai/gran";

export type SendPendingWhatsAppOptions = {
  /** When true, mark failed (tests WA→SMS fallback). */
  forceFail?: boolean;
  /** Meta Cloud API sender; when null, marks sent via dev log (parity with SMS). */
  sender?: MetaWhatsAppSender | null;
};

/**
 * Flush a pending WhatsApp outbox row (S4-08).
 * With Meta credentials → send gran_* template; without → dev log + mark sent.
 */
export async function sendPendingWhatsApp(
  prisma: PrismaClient,
  outboxId: string,
  options?: SendPendingWhatsAppOptions
): Promise<"sent" | "failed" | "skipped"> {
  const row = await prisma.notificationOutbox.findUnique({ where: { id: outboxId } });
  if (!row || row.status !== "pending" || row.channel !== "whatsapp") {
    return "skipped";
  }

  await prisma.notificationOutbox.update({
    where: { id: outboxId },
    data: { attempts: { increment: 1 } },
  });

  if (options?.forceFail) {
    const message = "WhatsApp send forced failure (test)";
    await prisma.notificationOutbox.update({
      where: { id: outboxId },
      data: { status: "failed" },
    });
    await prisma.notificationDlq.create({
      data: { outboxId, error: message },
    });
    return "failed";
  }

  const sender = options?.sender ?? null;
  const templatePayload = parseWhatsAppOutboxBody(row.body);

  if (!sender) {
    console.info(
      JSON.stringify({
        level: "info",
        message: "WhatsApp skipped (no Meta sender configured)",
        outboxId,
        msisdn: row.msisdn,
        templateId: row.templateId,
        preview: templatePayload?.preview?.slice(0, 120) ?? row.body.slice(0, 120),
      })
    );
    await prisma.notificationOutbox.update({
      where: { id: outboxId },
      data: { status: "sent" },
    });
    return "sent";
  }

  try {
    const templateName =
      templatePayload?.templateName ?? row.templateId ?? "gran_lesson_delivery_v1";
    const bodyParameters = templatePayload?.bodyParameters ?? [row.body];
    const result = await sender.sendTemplate({
      toMsisdn: row.msisdn,
      templateName,
      languageCode: templatePayload?.languageCode ?? "en",
      bodyParameters,
    });
    await prisma.notificationOutbox.update({
      where: { id: outboxId },
      data: { status: "sent" },
    });
    console.info(
      JSON.stringify({
        level: "info",
        message: "WhatsApp template sent",
        outboxId,
        msisdn: row.msisdn,
        templateId: templateName,
        providerMessageId: result.providerMessageId,
      })
    );
    return "sent";
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown WhatsApp error";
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
        message: "WhatsApp send failed",
        outboxId,
        msisdn: row.msisdn,
        error: message,
      })
    );
    return "failed";
  }
}
