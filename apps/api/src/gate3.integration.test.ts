/**
 * Sprint 5 / Gate 3 automated suite (S5-13).
 * TC-06 unlock after 5 lessons | TC-07 pass 4/5 advances week |
 * TC-08 fail then retake pass | TC-11 My Progress matches DB
 *
 * Run: npm run test:quiz  (alias: test:gate3)
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import {
  AVOCADO_COURSE_SLUG,
  CourseRepository,
  EnrolmentRepository,
  LessonLogRepository,
  ProgressService,
  QUIZ_UNLOCK_TEMPLATE_ID,
  QuizAttemptRepository,
  QuizRepository,
  QuizService,
} from "@godai/gran";
import { createApp } from "./app.js";
import { notifyQuizUnlock } from "./notifications/quiz-unlock.js";
import { prisma } from "./prisma.js";
import { loginAccessToken } from "./test/login-access-token.js";
import { registerUserFlow } from "./test/register-user-flow.js";

const TEST_MSISDN = `+2547${String((Date.now() + 514) % 100000000).padStart(8, "0")}`;
const runIntegration = process.env.RUN_INTEGRATION_TESTS === "1";

async function deliverWeekLessons(userId: string, courseId: string, weekNumber: number) {
  const lessons = await prisma.lesson.findMany({
    where: { courseId, weekNumber },
    orderBy: { lessonNumber: "asc" },
    take: 5,
  });
  expect(lessons.length).toBeGreaterThanOrEqual(5);

  const now = new Date();
  for (const lesson of lessons.slice(0, 5)) {
    await prisma.lessonLog.upsert({
      where: {
        userId_lessonId_channel: { userId, lessonId: lesson.id, channel: "sms" },
      },
      create: {
        userId,
        lessonId: lesson.id,
        deliveredAt: now,
        channel: "sms",
      },
      update: { deliveredAt: now },
    });
  }
}

describe.runIf(runIntegration)("Gate 3 / TC-06 TC-07 TC-08 TC-11 (S5-13)", () => {
  let userId: string;
  let courseId: string;
  let accessToken: string;
  let app: ReturnType<typeof createApp>;
  let quizService: QuizService;
  let progressService: ProgressService;

  beforeAll(async () => {
    await prisma.$queryRaw`SELECT 1`;

    await prisma.quizAttempt.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.assignment.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.lessonLog.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.enrolment.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.notificationOutbox.deleteMany({ where: { msisdn: TEST_MSISDN } });
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });

    app = createApp({ NODE_ENV: "development" }, { smsAdapter: null });

    const county = await prisma.location.findFirst({ where: { level: 1 } });
    expect(county).toBeTruthy();

    const course = await prisma.course.findUnique({ where: { slug: AVOCADO_COURSE_SLUG } });
    expect(course).toBeTruthy();
    courseId = course!.id;

    const registered = await registerUserFlow(app, TEST_MSISDN, county!.id, 600);
    userId = registered.userId;

    await prisma.user.update({
      where: { id: userId },
      data: { whatsappOptedIn: false },
    });

    accessToken = await loginAccessToken(app, TEST_MSISDN);

    await request(app)
      .post("/v1/enrolments")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ userId, courseId })
      .expect(201);

    const quizzes = new QuizRepository(prisma);
    const attempts = new QuizAttemptRepository(prisma);
    const enrolments = new EnrolmentRepository(prisma);
    const lessonLogs = new LessonLogRepository(prisma);
    quizService = new QuizService(quizzes, attempts, enrolments, lessonLogs);
    const courseRepo = new CourseRepository(prisma);
    progressService = new ProgressService(prisma, enrolments, attempts, {
      findById: (id) => courseRepo.findCourseById(id),
    });
  });

  afterAll(async () => {
    await prisma.quizAttempt.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.assignment.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.lessonLog.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.enrolment.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.notificationOutbox.deleteMany({ where: { msisdn: TEST_MSISDN } });
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });
  });

  it("TC-06: quiz unlocks after 5 delivered lessons + unlock notify", async () => {
    await deliverWeekLessons(userId, courseId, 1);

    const status = await quizService.getUnlockStatus(userId, courseId, 1);
    expect(status.unlocked).toBe(true);
    expect(status.deliveredCount).toBeGreaterThanOrEqual(5);
    expect(status.quiz).toBeTruthy();

    const notify = await notifyQuizUnlock(
      prisma,
      {
        send: async () => ({ status: "sent" as const, providerMessageId: "gate3-unlock" }),
      },
      { nodeEnv: "test", allowlist: [TEST_MSISDN] },
      { userId, courseId, weekNumber: 1 }
    );
    expect(notify.status).toBe("sent");
    if (notify.status !== "sent") return;
    expect(notify.channel).toBe("sms");

    const outbox = await prisma.notificationOutbox.findFirst({
      where: {
        msisdn: TEST_MSISDN,
        templateId: QUIZ_UNLOCK_TEMPLATE_ID,
      },
      orderBy: { createdAt: "desc" },
    });
    expect(outbox).toBeTruthy();
    expect(outbox?.body.toLowerCase()).toContain("quiz");
  });

  it("TC-07: pass 4/5 advances week + records attempt", async () => {
    const result = await quizService.submitAttempt({
      userId,
      weekNumber: 1,
      answers: ["C", "C", "C", "C", "A"],
      channel: "ussd",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.passed).toBe(true);
    expect(result.score).toBe(4);
    expect(result.weekAdvanced).toBe(true);

    const enrolment = await prisma.enrolment.findFirst({
      where: { userId, status: "active" },
    });
    expect(enrolment?.currentWeek).toBe(2);
  });

  it("TC-08: fail then retake pass advances week", async () => {
    await deliverWeekLessons(userId, courseId, 2);

    const fail = await quizService.submitAttempt({
      userId,
      weekNumber: 2,
      answers: ["A", "A", "A", "A", "A"],
      channel: "ussd",
    });
    expect(fail.ok && fail.passed === false).toBe(true);
    if (!fail.ok) return;
    expect(fail.attemptsRemaining).toBe(1);
    expect(fail.weekAdvanced).toBe(false);

    const pass = await quizService.submitAttempt({
      userId,
      weekNumber: 2,
      answers: ["C", "C", "C", "C", "C"],
      channel: "ussd",
    });
    expect(pass.ok && pass.passed).toBe(true);
    if (!pass.ok) return;
    expect(pass.weekAdvanced).toBe(true);
    expect(pass.blocked).toBe(false);

    const enrolment = await prisma.enrolment.findFirst({
      where: { userId, status: "active" },
    });
    expect(enrolment?.currentWeek).toBe(3);
  });

  it("TC-11: My Progress matches DB aggregates", async () => {
    const lookup = await progressService.getForUser(userId);
    expect(lookup.status).toBe("ok");
    if (lookup.status !== "ok") return;

    const [delivered, confirmed, assignments] = await Promise.all([
      prisma.lessonLog.count({
        where: { userId, deliveredAt: { not: null }, lesson: { courseId } },
      }),
      prisma.lessonLog.count({
        where: { userId, readConfirmedAt: { not: null }, lesson: { courseId } },
      }),
      prisma.assignment.count({
        where: { userId, courseId, submitted: true },
      }),
    ]);

    const enrolment = await prisma.enrolment.findFirst({
      where: { userId, status: "active" },
    });

    expect(lookup.progress.lessonsDelivered).toBe(delivered);
    expect(lookup.progress.lessonsConfirmed).toBe(confirmed);
    expect(lookup.progress.assignmentsSubmitted).toBe(assignments);
    expect(lookup.progress.currentWeek).toBe(enrolment?.currentWeek);
    expect(lookup.progress.currentWeek).toBe(3);
    expect(lookup.progress.quizzesPassed).toBe(2);
    expect(delivered).toBeGreaterThanOrEqual(10);
  });
});
