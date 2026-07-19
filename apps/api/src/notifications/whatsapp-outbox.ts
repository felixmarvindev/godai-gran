import type { PrismaClient } from "@prisma/client";
import type { WhatsAppSender } from "@godai/channels";
import { parseWhatsAppOutboxBody } from "@godai/gran";
import { createDomainEventPublisher } from "../events/domain-event-publisher.js";

export type SendPendingWhatsAppOptions = {
  /** When true, mark failed (tests WA→SMS fallback). */
  forceFail?: boolean;
  /** Active WhatsApp provider sender; when null, marks sent via dev log (parity with SMS). */
  sender?: WhatsAppSender | null;
};

/**
 * Flush a pending WhatsApp outbox row.
 * With sender → provider send (Wasender text / Meta template); without → dev log + mark sent.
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
  const text = resolveOutboxText(row.body, templatePayload);
  const templateName = templatePayload?.templateName ?? row.templateId ?? undefined;
  const bodyParameters = templatePayload?.bodyParameters;
  const languageCode = templatePayload?.languageCode ?? "en";

  if (!sender) {
    console.info(
      JSON.stringify({
        level: "info",
        message: "WhatsApp skipped (no sender configured)",
        outboxId,
        msisdn: row.msisdn,
        templateId: row.templateId,
        preview: text.slice(0, 120),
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
        channel: "whatsapp",
        providerMessageId: "dev-skip",
      },
      { correlationId: row.correlationId ?? undefined }
    );
    return "sent";
  }

  try {
    const result = await sender.send({
      toMsisdn: row.msisdn,
      text,
      ...(templateName !== undefined ? { templateName } : {}),
      ...(bodyParameters !== undefined ? { bodyParameters: [...bodyParameters] } : {}),
      languageCode,
      ...(row.correlationId ? { correlationId: row.correlationId } : {}),
    });
    await prisma.notificationOutbox.update({
      where: { id: outboxId },
      data: { status: "sent" },
    });
    await createDomainEventPublisher(prisma).messageDelivered(
      {
        outboxId,
        msisdn: row.msisdn,
        channel: "whatsapp",
        providerMessageId: result.providerMessageId,
      },
      { correlationId: row.correlationId ?? undefined }
    );
    console.info(
      JSON.stringify({
        level: "info",
        message: "WhatsApp message sent",
        outboxId,
        msisdn: row.msisdn,
        templateId: templateName ?? row.templateId,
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

function resolveOutboxText(
  rawBody: string,
  templatePayload: ReturnType<typeof parseWhatsAppOutboxBody>
): string {
  if (templatePayload?.preview?.trim()) {
    return templatePayload.preview;
  }
  if (templatePayload?.bodyParameters?.length) {
    return templatePayload.bodyParameters.join("\n");
  }
  return rawBody;
}
