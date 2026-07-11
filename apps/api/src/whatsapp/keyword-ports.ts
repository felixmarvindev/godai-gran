import type { PrismaClient } from "@prisma/client";
import type { EnrolmentPausePort, KeywordHandlerUserLookup, LessonLogPort } from "@godai/gran";

export function createPrismaKeywordUserLookup(prisma: PrismaClient): KeywordHandlerUserLookup {
  return {
    async findByMsisdn(msisdn) {
      const user = await prisma.user.findUnique({
        where: { msisdn },
        select: { id: true },
      });
      return user;
    },
  };
}

export function createPrismaLessonLogPort(prisma: PrismaClient): LessonLogPort {
  return {
    async confirmLatestDeliveredRead(userId) {
      const log = await prisma.lessonLog.findFirst({
        where: { userId, deliveredAt: { not: null } },
        orderBy: { deliveredAt: "desc" },
      });
      if (!log) {
        return null;
      }
      if (log.readConfirmedAt) {
        return { lessonLogId: log.id };
      }
      await prisma.lessonLog.update({
        where: { id: log.id },
        data: { readConfirmedAt: new Date() },
      });
      return { lessonLogId: log.id };
    },
  };
}

export function createPrismaEnrolmentPausePort(prisma: PrismaClient): EnrolmentPausePort {
  return {
    async pauseActive(userId) {
      const result = await prisma.enrolment.updateMany({
        where: { userId, status: "active" },
        data: { status: "paused" },
      });
      return result.count > 0;
    },
    async resumePaused(userId) {
      const result = await prisma.enrolment.updateMany({
        where: { userId, status: "paused" },
        data: { status: "active" },
      });
      return result.count > 0;
    },
  };
}
