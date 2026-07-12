import type { ChannelType, PrismaClient } from "@prisma/client";

export type EnqueueNotificationInput = {
  msisdn: string;
  channel: ChannelType;
  body: string;
  templateId: string;
  idempotencyKey: string;
  correlationId?: string;
};

export type EnqueueNotificationResult =
  { outboxId: string; isNew: true } | { outboxId: string; isNew: false };

export async function enqueueNotification(
  prisma: PrismaClient,
  input: EnqueueNotificationInput
): Promise<EnqueueNotificationResult> {
  try {
    const row = await prisma.notificationOutbox.create({
      data: {
        msisdn: input.msisdn,
        channel: input.channel,
        body: input.body,
        templateId: input.templateId,
        idempotencyKey: input.idempotencyKey,
        status: "pending",
        correlationId: input.correlationId,
      },
    });
    return { outboxId: row.id, isNew: true };
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      const existing = await prisma.notificationOutbox.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) {
        return { outboxId: existing.id, isNew: false };
      }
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
