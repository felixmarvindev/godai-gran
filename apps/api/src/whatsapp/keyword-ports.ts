import type { PrismaClient } from "@prisma/client";
import {
  AssignmentRepository,
  AssignmentService,
  CourseRepository,
  EnrolmentRepository,
  LessonLogRepository,
  ProgressService,
  QUIZ_LESSONS_PER_WEEK,
  QuizAttemptRepository,
  QuizRepository,
  QuizService,
  CertificateRepository,
  CertificationEligibilityService,
  RemediationService,
  type AssignmentDonePort,
  type CertKeywordPort,
  type CertKeywordStatus,
  type EnrolmentPausePort,
  type KeywordHandlerUserLookup,
  type LessonLogPort,
  type ProgressKeywordPort,
  type QuizKeywordPort,
  type QuizKeywordStatus,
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
      const active = await prisma.enrolment.findMany({
        where: { userId, status: "active" },
        select: { id: true },
      });
      if (active.length === 0) return false;
      await prisma.enrolment.updateMany({
        where: { userId, status: "active" },
        data: { status: "paused" },
      });
      for (const e of active) {
        await prisma.auditEvent.create({
          data: {
            actorType: "user",
            actorId: userId,
            action: "enrolment.paused",
            resourceType: "enrolment",
            resourceId: e.id,
            payloadJson: { reason: "STOP_keyword" },
          },
        });
      }
      return true;
    },
    async resumePaused(userId) {
      const paused = await prisma.enrolment.findMany({
        where: { userId, status: "paused" },
        select: { id: true },
      });
      if (paused.length === 0) return false;
      await prisma.enrolment.updateMany({
        where: { userId, status: "paused" },
        data: { status: "active" },
      });
      for (const e of paused) {
        await prisma.auditEvent.create({
          data: {
            actorType: "user",
            actorId: userId,
            action: "enrolment.resumed",
            resourceType: "enrolment",
            resourceId: e.id,
            payloadJson: { reason: "RESUME_keyword" },
          },
        });
      }
      return true;
    },
  };
}

/** QUIZ keyword → unlock status for WA/SMS dial hint (S5-08 / S9-05). */
export function createPrismaQuizKeywordPort(prisma: PrismaClient): QuizKeywordPort {
  const quizzes = new QuizRepository(prisma);
  const attempts = new QuizAttemptRepository(prisma);
  const enrolments = new EnrolmentRepository(prisma);
  const lessonLogs = new LessonLogRepository(prisma);
  const remediation = new RemediationService(prisma);
  const service = new QuizService(quizzes, attempts, enrolments, lessonLogs, undefined, {
    isSupervisedRetestAvailable: (userId, quizId) =>
      remediation.isSupervisedRetestAvailable(userId, quizId),
    markPassed: (userId, quizId) => remediation.markPassed(userId, quizId),
    markRetestFailed: (userId, quizId) => remediation.markRetestFailed(userId, quizId),
  });

  return {
    async getStatus(userId: string): Promise<QuizKeywordStatus> {
      const enrolment = await enrolments.getActiveEnrolment(userId);
      if (!enrolment) {
        return { status: "unavailable" };
      }

      const preferWeek = enrolment.currentWeek;
      const candidates = [
        preferWeek,
        preferWeek - 1,
        ...Array.from({ length: 10 }, (_, i) => i + 1),
      ].filter((w, i, all) => w >= 1 && w <= 10 && all.indexOf(w) === i);

      let weekNumber = preferWeek;
      let status = await service.getUnlockStatus(userId, enrolment.courseId, preferWeek);

      for (const week of candidates) {
        const candidate = await service.getUnlockStatus(userId, enrolment.courseId, week);
        if (
          candidate.unlocked &&
          !candidate.alreadyPassed &&
          !candidate.blocked &&
          candidate.attemptsRemaining > 0
        ) {
          weekNumber = week;
          status = candidate;
          break;
        }
        if (candidate.unlocked || candidate.deliveredCount > 0) {
          weekNumber = week;
          status = candidate;
        }
      }

      if (status.alreadyPassed) {
        return { status: "already_passed", weekNumber };
      }
      if (status.supervisedRetestAvailable) {
        return { status: "retest_ready", weekNumber };
      }
      if (status.blocked && status.quiz) {
        const plan = await remediation.findByUserQuiz(userId, status.quiz.id);
        if (plan?.status === "pending_recap") {
          const lessons = await remediation.listRecapLessons(plan);
          const lessonLabels =
            lessons.length > 0
              ? lessons.map((l) => `L${l.lessonNumber}`).join(", ")
              : "week lessons";
          return { status: "recap_pending", weekNumber, lessonLabels };
        }
        return { status: "blocked", weekNumber };
      }
      if (status.blocked) {
        return { status: "blocked", weekNumber };
      }
      if (!status.unlocked) {
        return {
          status: "locked",
          weekNumber,
          deliveredCount: status.deliveredCount,
          needed: QUIZ_LESSONS_PER_WEEK,
        };
      }
      return {
        status: "ready",
        weekNumber,
        attemptsRemaining: status.attemptsRemaining,
      };
    },
  };
}

/** PROGRESS keyword → compact SMS/WA summary (S5-10). */
export function createPrismaProgressKeywordPort(prisma: PrismaClient): ProgressKeywordPort {
  const enrolments = new EnrolmentRepository(prisma);
  const attempts = new QuizAttemptRepository(prisma);
  const courseRepo = new CourseRepository(prisma);
  const service = new ProgressService(prisma, enrolments, attempts, {
    findById: (id) => courseRepo.findCourseById(id),
  });

  return {
    async getSummary(userId) {
      const result = await service.getForUser(userId);
      if (result.status !== "ok") {
        return { status: "unavailable" };
      }
      const p = result.progress;
      const avg = p.avgBestScorePct !== null ? ` avg${p.avgBestScorePct}%` : "";
      return {
        status: "ok",
        summary: `GRAN: Wk${p.currentWeek} L${p.currentLesson}/${p.totalLessons}. Del ${p.lessonsDelivered} Conf ${p.lessonsConfirmed}. Quiz ${p.quizzesPassed} pass${avg}. Assign ${p.assignmentsSubmitted}. Dial *384# → 3.`,
      };
    },
  };
}

/** DONE keyword → mark assignment submitted (S5-12 / AS-08). */
export function createPrismaAssignmentDonePort(prisma: PrismaClient): AssignmentDonePort {
  const enrolments = new EnrolmentRepository(prisma);
  const lessonLogs = new LessonLogRepository(prisma);
  const assignments = new AssignmentRepository(prisma);
  const service = new AssignmentService(enrolments, lessonLogs, assignments);
  return {
    markDone: (userId) => service.markDone(userId),
  };
}

/** CERT keyword → issued / eligible / not yet (S6-09). */
export function createPrismaCertKeywordPort(prisma: PrismaClient): CertKeywordPort {
  const certificates = new CertificateRepository(prisma);
  const enrolments = new EnrolmentRepository(prisma);
  const attempts = new QuizAttemptRepository(prisma);
  const assignments = new AssignmentRepository(prisma);
  const courses = new CourseRepository(prisma);
  const eligibility = new CertificationEligibilityService(prisma, attempts, assignments);

  return {
    async getStatus(userId: string): Promise<CertKeywordStatus> {
      const issued = await certificates.listByUser(userId);
      if (issued.length > 0) {
        const latest = issued[0]!;
        const course = await courses.findCourseById(latest.courseId);
        return {
          status: "issued",
          certificateCode: latest.certificateCode,
          courseTitle: course?.title ?? "Course",
        };
      }

      const enrolment = await enrolments.getActiveEnrolment(userId);
      if (!enrolment) {
        const any = await prisma.enrolment.findFirst({
          where: { userId, status: { in: ["active", "completed", "paused"] } },
          orderBy: { updatedAt: "desc" },
          select: { courseId: true },
        });
        if (!any) {
          return { status: "unavailable" };
        }
        const result = await eligibility.evaluate(userId, any.courseId);
        return { status: result.eligible ? "eligible" : "not_yet" };
      }

      const result = await eligibility.evaluate(userId, enrolment.courseId);
      return { status: result.eligible ? "eligible" : "not_yet" };
    },
  };
}
