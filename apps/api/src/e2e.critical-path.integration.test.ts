/**
 * Sprint 7 / S7-03 — E2E critical path.
 * reg → enrol → lesson confirm → quiz → cert verify
 *
 * Remaining weeks for cert eligibility are accelerated via DB seed after the
 * live quiz step (full 10-week wall-clock is not required for this suite).
 *
 * Run: npm run test:e2e
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import request from "supertest";
import {
  AVOCADO_COURSE_SLUG,
  CERTIFICATE_DISCLAIMER,
  EnrolmentRepository,
  LessonLogRepository,
  QuizAttemptRepository,
  QuizRepository,
  QuizService,
} from "@godai/gran";
import { META_WHATSAPP_PROVIDER_ID, sampleMetaTextWebhook } from "@godai/channels";
import { createApp } from "./app.js";
import { prisma } from "./prisma.js";
import { loginAccessToken } from "./test/login-access-token.js";
import { registerUserFlow } from "./test/register-user-flow.js";

const TEST_MSISDN = `+2547${String((Date.now() + 703) % 100000000).padStart(8, "0")}`;
const WHATSAPP_WEBHOOK_PATH = "/v1/webhooks/whatsapp/meta";
const runIntegration = process.env.RUN_INTEGRATION_TESTS === "1";
const FULL_NAME = "Gate 1 User 703";

/** Accelerate weeks 1–10 eligibility after live early-path steps (same thresholds as Gate 4). */
async function seedRemainingEligibility(userId: string, courseId: string) {
  const lessons = await prisma.lesson.findMany({
    where: { courseId },
    orderBy: { lessonNumber: "asc" },
    take: 50,
  });
  expect(lessons.length).toBeGreaterThanOrEqual(50);

  const now = new Date();
  for (let i = 0; i < lessons.length; i += 1) {
    const lesson = lessons[i]!;
    await prisma.lessonLog.upsert({
      where: {
        userId_lessonId_channel: { userId, lessonId: lesson.id, channel: "sms" },
      },
      create: {
        userId,
        lessonId: lesson.id,
        channel: "sms",
        deliveredAt: now,
        readConfirmedAt: i < 40 ? now : null,
      },
      update: {
        deliveredAt: now,
        readConfirmedAt: i < 40 ? now : null,
      },
    });
  }

  const quizzes = await prisma.quiz.findMany({
    where: { courseId },
    orderBy: { weekNumber: "asc" },
  });
  expect(quizzes.length).toBeGreaterThanOrEqual(10);

  for (let i = 0; i < quizzes.length; i += 1) {
    const quiz = quizzes[i]!;
    await prisma.quizAttempt.deleteMany({ where: { userId, quizId: quiz.id } });
    await prisma.quizAttempt.create({
      data: {
        userId,
        quizId: quiz.id,
        score: i < 7 ? 5 : 2,
        passed: i < 7,
        attemptNumber: 1,
        channel: "ussd",
        attemptedAt: now,
      },
    });
  }

  for (let week = 1; week <= 7; week += 1) {
    await prisma.assignment.upsert({
      where: {
        userId_courseId_weekNumber: { userId, courseId, weekNumber: week },
      },
      create: {
        userId,
        courseId,
        weekNumber: week,
        submitted: true,
        submittedAt: now,
      },
      update: { submitted: true, submittedAt: now },
    });
  }
}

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

describe.runIf(runIntegration)("E2E critical path S7-03", () => {
  let userId: string;
  let courseId: string;
  let accessToken: string;
  let app: ReturnType<typeof createApp>;
  let quizService: QuizService;
  let certificateCode: string;

  beforeAll(async () => {
    await prisma.$queryRaw`SELECT 1`;

    await prisma.certificate.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.quizAttempt.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.assignment.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.lessonLog.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.enrolment.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.notificationOutbox.deleteMany({ where: { msisdn: TEST_MSISDN } });
    await prisma.webhookEvent.deleteMany({
      where: {
        providerId: META_WHATSAPP_PROVIDER_ID,
        idempotencyKey: { startsWith: "wamid.e2e." },
      },
    });
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });

    app = createApp(
      { NODE_ENV: "development" },
      {
        smsAdapter: {
          send: async () => ({ providerMessageId: "e2e-sms", status: "sent" as const }),
        },
        startLessonCron: false,
      }
    );

    const county = await prisma.location.findFirst({ where: { level: 1 } });
    expect(county).toBeTruthy();

    const course = await prisma.course.findUnique({ where: { slug: AVOCADO_COURSE_SLUG } });
    expect(course).toBeTruthy();
    courseId = course!.id;

    await prisma.lesson.updateMany({
      where: { courseId, lessonNumber: 1 },
      data: {
        status: "published",
        publishedAt: new Date(),
        bodyText:
          "Welcome to GRAN Avocado Training! Learn how to improve quality, increase profits, access markets and grow your avocado business with daily lessons.",
      },
    });

    const registered = await registerUserFlow(app, TEST_MSISDN, county!.id, 703);
    userId = registered.userId;

    await prisma.user.update({
      where: { id: userId },
      data: { whatsappOptedIn: false, fullName: FULL_NAME },
    });

    accessToken = await loginAccessToken(app, TEST_MSISDN);

    await request(app)
      .post("/v1/enrolments")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ userId, courseId })
      .expect(201);

    const enrolment = await prisma.enrolment.findFirst({
      where: { userId, courseId, status: "active" },
    });
    expect(enrolment?.currentWeek).toBe(1);
    expect(enrolment?.currentLesson).toBe(1);

    quizService = new QuizService(
      new QuizRepository(prisma),
      new QuizAttemptRepository(prisma),
      new EnrolmentRepository(prisma),
      new LessonLogRepository(prisma)
    );
  }, 60_000);

  afterAll(async () => {
    await prisma.certificate.deleteMany({ where: { userId } });
    await prisma.quizAttempt.deleteMany({ where: { userId } });
    await prisma.assignment.deleteMany({ where: { userId } });
    await prisma.lessonLog.deleteMany({ where: { userId } });
    await prisma.enrolment.deleteMany({ where: { userId } });
    await prisma.notificationOutbox.deleteMany({ where: { msisdn: TEST_MSISDN } });
    await prisma.webhookEvent.deleteMany({
      where: {
        providerId: META_WHATSAPP_PROVIDER_ID,
        idempotencyKey: { startsWith: "wamid.e2e." },
      },
    });
    await prisma.user.deleteMany({ where: { id: userId } });
  });

  it("lesson: admin dispatch delivers + keyword 1 confirms read", async () => {
    const dispatch = await request(app)
      .post("/v1/admin/lessons/dispatch")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ userId, respectWeekdaySchedule: false })
      .expect(200);

    expect(dispatch.body.dispatched).toBe(1);
    expect(dispatch.body.results[0].status).toBe("delivered");

    const before = await prisma.lessonLog.findFirst({
      where: { userId, deliveredAt: { not: null } },
      orderBy: { deliveredAt: "desc" },
    });
    expect(before).toBeTruthy();
    expect(before!.readConfirmedAt).toBeNull();

    const digits = TEST_MSISDN.replace(/\D/g, "");
    const wamid = `wamid.e2e.${randomUUID()}`;
    await request(app)
      .post(WHATSAPP_WEBHOOK_PATH)
      .send(
        sampleMetaTextWebhook({
          wamid,
          from: digits,
          body: "1",
        })
      )
      .expect(200);

    const after = await prisma.lessonLog.findUnique({ where: { id: before!.id } });
    expect(after?.readConfirmedAt).toBeTruthy();
  }, 60_000);

  it("quiz: week 1 unlocks after 5 delivered lessons and pass advances week", async () => {
    await deliverWeekLessons(userId, courseId, 1);

    const status = await quizService.getUnlockStatus(userId, courseId, 1);
    expect(status.unlocked).toBe(true);

    const result = await quizService.submitAttempt({
      userId,
      weekNumber: 1,
      answers: ["C", "C", "C", "C", "A"],
      channel: "ussd",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.passed).toBe(true);
    expect(result.weekAdvanced).toBe(true);

    const enrolment = await prisma.enrolment.findFirst({
      where: { userId, status: "active" },
    });
    expect(enrolment?.currentWeek).toBe(2);
  });

  it("cert: accelerate remaining eligibility → generate → public verify", async () => {
    await seedRemainingEligibility(userId, courseId);

    const gen = await request(app)
      .post("/v1/certificates/generate")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ courseId })
      .expect(201);

    expect(gen.body.status).toBe("issued");
    certificateCode = gen.body.certificate.certificateCode as string;
    expect(certificateCode).toMatch(/^GRAN-/);

    const verify = await request(app).get(`/v1/certificates/verify/${certificateCode}`).expect(200);

    expect(verify.body).toMatchObject({
      valid: true,
      holderName: FULL_NAME,
      certificateCode,
    });
    expect(verify.body.courseTitle).toContain("Avocado");
    expect(verify.body.issuedAt).toBeTruthy();
    expect(verify.body.disclaimer).toBe(CERTIFICATE_DISCLAIMER);
  }, 60_000);
});
