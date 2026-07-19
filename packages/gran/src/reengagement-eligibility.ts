import type { PrismaClient } from "@prisma/client";
import {
  REENGAGEMENT_INACTIVE_DAYS,
  reengagementCutoff,
  reengagementEpisodeKey,
} from "./reengagement.js";

export type ReengagementTarget = {
  userId: string;
  enrolmentId: string;
  courseId: string;
  courseName: string;
  weekNumber: number;
  currentLesson: number;
  lessonsRemaining: number;
  lastActivityAt: Date;
  episodeKey: string;
  msisdn: string;
  fullName: string;
  whatsappOptedIn: boolean;
};

/**
 * Active enrolments with no activity for ≥14 days (S9-03).
 * Skips paused enrolments (STOP). Episode keyed by last-activity date.
 */
export async function listReengagementTargets(
  prisma: PrismaClient,
  options: { now?: Date; inactiveDays?: number } = {}
): Promise<ReengagementTarget[]> {
  const now = options.now ?? new Date();
  const inactiveDays = options.inactiveDays ?? REENGAGEMENT_INACTIVE_DAYS;
  const cutoff = reengagementCutoff(now, inactiveDays);

  const enrolments = await prisma.enrolment.findMany({
    where: { status: "active" },
    select: {
      id: true,
      userId: true,
      courseId: true,
      currentWeek: true,
      currentLesson: true,
      createdAt: true,
      user: {
        select: {
          msisdn: true,
          fullName: true,
          whatsappOptedIn: true,
          status: true,
        },
      },
      course: { select: { title: true, totalLessons: true } },
    },
  });

  const targets: ReengagementTarget[] = [];

  for (const enrolment of enrolments) {
    if (enrolment.user.status !== "active") continue;

    const [logs, quizAttempts, assignments] = await Promise.all([
      prisma.lessonLog.findMany({
        where: { userId: enrolment.userId },
        select: { deliveredAt: true, readConfirmedAt: true },
      }),
      prisma.quizAttempt.findMany({
        where: { userId: enrolment.userId },
        select: { attemptedAt: true },
      }),
      prisma.assignment.findMany({
        where: {
          userId: enrolment.userId,
          courseId: enrolment.courseId,
          submitted: true,
        },
        select: { submittedAt: true },
      }),
    ]);

    const activityDates: Date[] = [enrolment.createdAt];
    for (const l of logs) {
      if (l.readConfirmedAt) activityDates.push(l.readConfirmedAt);
      if (l.deliveredAt) activityDates.push(l.deliveredAt);
    }
    for (const a of quizAttempts) activityDates.push(a.attemptedAt);
    for (const a of assignments) {
      if (a.submittedAt) activityDates.push(a.submittedAt);
    }
    const lastActivityAt = activityDates.reduce((max, d) =>
      d.getTime() > max.getTime() ? d : max
    );

    if (lastActivityAt.getTime() > cutoff.getTime()) continue;

    const totalLessons = enrolment.course.totalLessons;
    const lessonsRemaining = Math.max(0, totalLessons - (enrolment.currentLesson - 1));
    targets.push({
      userId: enrolment.userId,
      enrolmentId: enrolment.id,
      courseId: enrolment.courseId,
      courseName: enrolment.course.title,
      weekNumber: enrolment.currentWeek,
      currentLesson: enrolment.currentLesson,
      lessonsRemaining,
      lastActivityAt,
      episodeKey: reengagementEpisodeKey(lastActivityAt),
      msisdn: enrolment.user.msisdn,
      fullName: enrolment.user.fullName,
      whatsappOptedIn: enrolment.user.whatsappOptedIn,
    });
  }

  return targets;
}
