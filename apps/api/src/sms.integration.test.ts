import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { AVOCADO_COURSE_SLUG } from "@godai/gran";
import { createApp } from "./app.js";
import { prisma } from "./prisma.js";
import { loginAccessToken } from "./test/login-access-token.js";
import { registerUserFlow } from "./test/register-user-flow.js";

/** Unique MSISDN to avoid OTP rate-limit / outbox collision across suites. */
const TEST_MSISDN = `+2547${String((Date.now() + 42) % 100000000).padStart(8, "0")}`;
const runIntegration = process.env.RUN_INTEGRATION_TESTS === "1";

describe.runIf(runIntegration)("SMS outbox milestones (S3-13)", () => {
  beforeAll(async () => {
    await prisma.$queryRaw`SELECT 1`;
    await prisma.notificationOutbox.deleteMany({ where: { msisdn: TEST_MSISDN } });
    await prisma.enrolment.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });
  });

  afterAll(async () => {
    await prisma.notificationOutbox.deleteMany({ where: { msisdn: TEST_MSISDN } });
    await prisma.enrolment.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });
  });

  it("enqueues OTP + enrolment confirmation SMS rows", async () => {
    const app = createApp({ NODE_ENV: "development" }, { smsAdapter: null });
    const county = await prisma.location.findFirst({ where: { level: 1 } });
    expect(county).toBeTruthy();

    const course = await prisma.course.findUnique({ where: { slug: AVOCADO_COURSE_SLUG } });
    expect(course?.status).toBe("published");

    const { userId } = await registerUserFlow(app, TEST_MSISDN, county!.id, 400);

    const otpRows = await prisma.notificationOutbox.findMany({
      where: { msisdn: TEST_MSISDN, templateId: "gran_otp_v1" },
    });
    expect(otpRows.length).toBeGreaterThanOrEqual(1);
    expect(otpRows[0]!.channel).toBe("sms");

    const welcome = await prisma.notificationOutbox.findFirst({
      where: { msisdn: TEST_MSISDN, templateId: "gran_registration_welcome_v1" },
    });
    expect(welcome).not.toBeNull();
    expect(welcome!.body).toMatch(/registered/i);

    const accessToken = await loginAccessToken(app, TEST_MSISDN);

    await request(app)
      .post("/v1/enrolments")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ userId, courseId: course!.id })
      .expect(201);

    const enrolSms = await prisma.notificationOutbox.findFirst({
      where: { msisdn: TEST_MSISDN, templateId: "gran_enrolment_confirmation_v1" },
    });
    expect(enrolSms).not.toBeNull();
    expect(enrolSms!.body).toMatch(/Enrolled/i);
    expect(enrolSms!.idempotencyKey).toMatch(/^enrol-confirm:/);
    expect(enrolSms!.status).toBe("sent"); // skipped adapter marks sent
  });
});
