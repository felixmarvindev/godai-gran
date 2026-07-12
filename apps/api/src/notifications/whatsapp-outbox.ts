import type { PrismaClient } from "@prisma/client";

export type SendPendingWhatsAppOptions = {
  /** When true, mark failed (tests WA→SMS fallback). Default: mark sent via dev log. */
  forceFail?: boolean;
};

/**
 * Flush a pending WhatsApp outbox row.
 * Until Meta Cloud API send lands (S4-08), marks sent via dev log when credentials absent.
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

  console.info(
    JSON.stringify({
      level: "info",
      message: "WhatsApp lesson queued (dev log; Meta send in S4-08)",
      outboxId,
      msisdn: row.msisdn,
      templateId: row.templateId,
    })
  );
  await prisma.notificationOutbox.update({
    where: { id: outboxId },
    data: { status: "sent" },
  });
  return "sent";
}
