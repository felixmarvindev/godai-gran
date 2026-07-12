import type { PrismaClient } from "@prisma/client";
import {
  LessonLogRepository,
  type EnrolmentPausePort,
  type KeywordHandlerUserLookup,
  type LessonLogPort,
} from "@godai/gran";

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
  return new LessonLogRepository(prisma);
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
