/**
 * Sprint 6 / Gate 4 cert automated suite (S6-13).
 * AS-09 issue + notify | AS-09b remedial | TC-17 public verify
 *
 * Run: npm run test:cert  (alias: test:gate4)
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { AVOCADO_COURSE_SLUG, CERTIFICATE_DISCLAIMER, CertificateRepository } from "@godai/gran";
import { createApp } from "./app.js";
import { prisma } from "./prisma.js";
import { loginAccessToken } from "./test/login-access-token.js";
import { registerUserFlow } from "./test/register-user-flow.js";
import { issueCertificateAndNotify } from "./notifications/certificate-delivery.js";
import type { SmsAdapter } from "@godai/channels";

const TEST_MSISDN = `+2547${String((Date.now() + 613) % 100000000).padStart(8, "0")}`;
const runIntegration = process.env.RUN_INTEGRATION_TESTS === "1";

async function seedEligibility(userId: string, courseId: string) {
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

describe.runIf(runIntegration)("Gate 4 / AS-09 AS-09b TC-17 (S6-13)", () => {
  let userId: string;
  let courseId: string;
  let accessToken: string;
  let app: ReturnType<typeof createApp>;
  let fullName: string;

  beforeAll(async () => {
    await prisma.$queryRaw`SELECT 1`;

    await prisma.certificate.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.quizAttempt.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.assignment.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.lessonLog.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.enrolment.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.notificationOutbox.deleteMany({ where: { msisdn: TEST_MSISDN } });
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });

    app = createApp({ NODE_ENV: "development" }, { smsAdapter: null, startLessonCron: false });

    const county = await prisma.location.findFirst({ where: { level: 1 } });
    expect(county).toBeTruthy();

    const course = await prisma.course.findUnique({ where: { slug: AVOCADO_COURSE_SLUG } });
    expect(course).toBeTruthy();
    courseId = course!.id;

    const registered = await registerUserFlow(app, TEST_MSISDN, county!.id, 613);
    userId = registered.userId;
    fullName = "Gate 1 User 613";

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
  }, 60_000);

  afterAll(async () => {
    await prisma.certificate.deleteMany({ where: { userId } });
    await prisma.quizAttempt.deleteMany({ where: { userId } });
    await prisma.assignment.deleteMany({ where: { userId } });
    await prisma.lessonLog.deleteMany({ where: { userId } });
    await prisma.enrolment.deleteMany({ where: { userId } });
    await prisma.notificationOutbox.deleteMany({ where: { msisdn: TEST_MSISDN } });
    await prisma.user.deleteMany({ where: { id: userId } });
  });

  it("AS-09b: POST /certificates/generate returns 422 when not eligible", async () => {
    const res = await request(app)
      .post("/v1/certificates/generate")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ courseId })
      .expect(422);

    expect(res.body.status).toBe("not_eligible");
    expect(res.body.eligibility.eligible).toBe(false);
    const cert = await prisma.certificate.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    expect(cert).toBeNull();
  });

  it("AS-09: eligible learner gets certificate row + delivery notify", async () => {
    await seedEligibility(userId, courseId);

    const smsAdapter = {
      send: async () => ({ providerMessageId: "cert-sms-1", status: "sent" as const }),
    } as unknown as SmsAdapter;

    const result = await issueCertificateAndNotify(
      prisma,
      smsAdapter,
      { nodeEnv: "test", allowlist: [TEST_MSISDN] },
      { userId, courseId }
    );

    expect(result.issue.status).toBe("issued");
    if (result.issue.status !== "issued") {
      return;
    }
    expect(result.issue.certificate.certificateCode).toMatch(/^GRAN-/);
    expect(result.notify?.status).toBe("sent");

    const row = await new CertificateRepository(prisma).findByUserCourse(userId, courseId);
    expect(row?.certificateCode).toBe(result.issue.certificate.certificateCode);
  }, 60_000);

  it("TC-17: public verify returns name, course, issuedAt + disclaimer", async () => {
    const cert = await prisma.certificate.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    expect(cert).toBeTruthy();

    const res = await request(app)
      .get(`/v1/certificates/verify/${cert!.certificateCode}`)
      .expect(200);

    expect(res.body).toMatchObject({
      valid: true,
      holderName: fullName,
      certificateCode: cert!.certificateCode,
    });
    expect(res.body.courseTitle).toContain("Avocado");
    expect(res.body.issuedAt).toBeTruthy();
    expect(res.body.disclaimer).toBe(CERTIFICATE_DISCLAIMER);
  });
});
