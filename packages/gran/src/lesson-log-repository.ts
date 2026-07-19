import type { LessonLog, PrismaClient } from "@prisma/client";
import type { CreateDeliveryLogInput, LessonLogDto } from "./types.js";
import type { LessonLogPort } from "./inbound-keyword-handler.js";

function toLessonLogDto(log: LessonLog): LessonLogDto {
  return {
    id: log.id,
    userId: log.userId,
    lessonId: log.lessonId,
    channel: log.channel,
    providerId: log.providerId,
    deliveredAt: log.deliveredAt,
    readConfirmedAt: log.readConfirmedAt,
    createdAt: log.createdAt,
  };
}

export class LessonLogRepository implements LessonLogPort {
  constructor(private readonly prisma: PrismaClient) {}

  async createDeliveryLog(input: CreateDeliveryLogInput): Promise<LessonLogDto> {
    try {
      const log = await this.prisma.lessonLog.create({
        data: {
          userId: input.userId,
          lessonId: input.lessonId,
          channel: input.channel,
          providerId: input.providerId ?? null,
          deliveredAt: input.deliveredAt ?? null,
        },
      });
      return toLessonLogDto(log);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        const existing = await this.prisma.lessonLog.findUnique({
          where: {
            userId_lessonId_channel: {
              userId: input.userId,
              lessonId: input.lessonId,
              channel: input.channel,
            },
          },
        });
        if (existing) {
          return toLessonLogDto(existing);
        }
      }
      throw error;
    }
  }

  async markDelivered(
    logId: string,
    deliveredAt: Date = new Date(),
    providerId?: string | null
  ): Promise<LessonLogDto> {
    const log = await this.prisma.lessonLog.update({
      where: { id: logId },
      data: {
        deliveredAt,
        ...(providerId !== undefined ? { providerId } : {}),
      },
    });
    return toLessonLogDto(log);
  }

  async findLatestDelivered(userId: string): Promise<LessonLogDto | null> {
    const log = await this.prisma.lessonLog.findFirst({
      where: { userId, deliveredAt: { not: null } },
      orderBy: { deliveredAt: "desc" },
    });
    return log ? toLessonLogDto(log) : null;
  }

  async findByUserLessonChannel(
    userId: string,
    lessonId: string,
    channel: CreateDeliveryLogInput["channel"]
  ): Promise<LessonLogDto | null> {
    const log = await this.prisma.lessonLog.findUnique({
      where: {
        userId_lessonId_channel: { userId, lessonId, channel },
      },
    });
    return log ? toLessonLogDto(log) : null;
  }

  async confirmLatestDeliveredRead(
    userId: string
  ): Promise<{ lessonLogId: string; lessonId: string } | null> {
    const log = await this.findLatestDelivered(userId);
    if (!log) {
      return null;
    }
    if (log.readConfirmedAt) {
      return { lessonLogId: log.id, lessonId: log.lessonId };
    }
    await this.prisma.lessonLog.update({
      where: { id: log.id },
      data: { readConfirmedAt: new Date() },
    });
    return { lessonLogId: log.id, lessonId: log.lessonId };
  }

  /**
   * Delivered ≥ cutoff, not confirmed, user has an active enrolment (skips paused).
   * Used by S4-10 reminder scan.
   */
  async listUnconfirmedDeliveriesOlderThan(cutoff: Date): Promise<LessonLogDto[]> {
    const logs = await this.prisma.lessonLog.findMany({
      where: {
        deliveredAt: { not: null, lte: cutoff },
        readConfirmedAt: null,
        user: {
          enrolments: {
            some: { status: "active" },
          },
        },
      },
      orderBy: { deliveredAt: "asc" },
    });
    return logs.map(toLessonLogDto);
  }

  /** Count delivered lesson_logs for a course week (mastery unlock). */
  async countDeliveredForWeek(
    userId: string,
    courseId: string,
    weekNumber: number
  ): Promise<number> {
    return this.prisma.lessonLog.count({
      where: {
        userId,
        deliveredAt: { not: null },
        lesson: { courseId, weekNumber },
      },
    });
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: string }).code === "P2002"
  );
}
