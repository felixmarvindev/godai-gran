import type { PrismaClient } from "@prisma/client";
import type { WeekBlockedEvent } from "@godai/gran";
import { enqueueNotification } from "./notification-outbox.js";

export const WEEK_BLOCKED_TEMPLATE_ID = "gran_quiz_blocked_remedial_v1" as const;

export function buildWeekBlockedStubMessage(input: {
  fullName: string;
  weekNumber: number;
}): string {
  const name = input.fullName.trim().split(/\s+/)[0] || "Learner";
  return `Hi ${name}, Week ${input.weekNumber} quiz is blocked after 2 fails. Ask your field agent or dial *384# for help.`;
}

export function weekBlockedIdempotencyKey(
  userId: string,
  courseId: string,
  weekNumber: number
): string {
  return `quiz-blocked:${userId}:${courseId}:${weekNumber}`;
}

/**
 * Stub remediation notify for blocked week (S6-11 / TC-09).
 * Enqueues SMS-shaped outbox row; does not require live adapter.
 */
export async function notifyWeekBlockedStub(
  prisma: PrismaClient,
  event: WeekBlockedEvent
): Promise<{
  status: "queued" | "already_queued";
  userId: string;
  weekNumber: number;
  outboxId: string;
  message: string;
  channel: "stub";
}> {
  const user = await prisma.user.findUnique({
    where: { id: event.userId },
    select: { msisdn: true, fullName: true },
  });
  const message = buildWeekBlockedStubMessage({
    fullName: user?.fullName ?? "Learner",
    weekNumber: event.weekNumber,
  });
  const msisdn = user?.msisdn ?? "unknown";
  const outbox = await enqueueNotification(prisma, {
    msisdn,
    channel: "sms",
    body: message,
    templateId: WEEK_BLOCKED_TEMPLATE_ID,
    idempotencyKey: weekBlockedIdempotencyKey(event.userId, event.courseId, event.weekNumber),
    correlationId: event.quizId,
  });

  return {
    status: outbox.isNew ? "queued" : "already_queued",
    userId: event.userId,
    weekNumber: event.weekNumber,
    outboxId: outbox.outboxId,
    message,
    channel: "stub",
  };
}

export function createOnWeekBlockedHandler(prisma: PrismaClient) {
  return async (event: WeekBlockedEvent) => {
    await notifyWeekBlockedStub(prisma, event);
  };
}
