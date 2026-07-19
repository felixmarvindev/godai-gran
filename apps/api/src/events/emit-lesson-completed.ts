import type { PrismaClient } from "@prisma/client";
import type { DomainEventPublisher } from "./domain-event-publisher.js";

/**
 * Load lesson log + lesson metadata and emit gran.lesson.completed (S8-08).
 * No-op when log/lesson missing (idempotent confirm paths still safe).
 */
export async function emitLessonCompletedFromLog(
  prisma: PrismaClient,
  events: DomainEventPublisher,
  input: { userId: string; lessonLogId: string },
  options?: { correlationId?: string }
): Promise<void> {
  const log = await prisma.lessonLog.findUnique({
    where: { id: input.lessonLogId },
    select: {
      userId: true,
      lessonId: true,
      channel: true,
      lesson: { select: { weekNumber: true } },
    },
  });
  if (!log || log.userId !== input.userId) {
    return;
  }
  await events.lessonCompleted(
    {
      userId: log.userId,
      lessonId: log.lessonId,
      weekNumber: log.lesson.weekNumber,
      channel: log.channel,
    },
    options
  );
}
