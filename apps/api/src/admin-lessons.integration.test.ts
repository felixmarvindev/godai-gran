import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { AVOCADO_COURSE_SLUG } from "@godai/gran";
import { createApp } from "./app.js";
import { prisma } from "./prisma.js";
import { loginAccessToken } from "./test/login-access-token.js";
import { registerUserFlow } from "./test/register-user-flow.js";

const TEST_MSISDN = `+2547${String((Date.now() + 700) % 100000000).padStart(8, "0")}`;
const runIntegration = process.env.RUN_INTEGRATION_TESTS === "1";

describe.runIf(runIntegration)("admin lesson dispatch (S4-07 / Gate 2)", () => {
  beforeAll(async () => {
    await prisma.$queryRaw`SELECT 1`;
    await prisma.lessonLog.deleteMany({
      where: { user: { msisdn: TEST_MSISDN } },
    });
    await prisma.enrolment.deleteMany({
      where: { user: { msisdn: TEST_MSISDN } },
    });
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });
  });

  afterAll(async () => {
    await prisma.lessonLog.deleteMany({
      where: { user: { msisdn: TEST_MSISDN } },
    });
    await prisma.enrolment.deleteMany({
      where: { user: { msisdn: TEST_MSISDN } },
    });
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });
  });

  it("POST /v1/admin/lessons/dispatch delivers within 60s (Gate 2)", async () => {
    const app = createApp({ NODE_ENV: "development" }, { smsAdapter: null });

    const county = await prisma.location.findFirst({ where: { level: 1 } });
    expect(county).toBeTruthy();

    const course = await prisma.course.findUnique({ where: { slug: AVOCADO_COURSE_SLUG } });
    expect(course).toBeTruthy();

    await prisma.lesson.updateMany({
      where: { courseId: course!.id, lessonNumber: 1 },
      data: { status: "published", publishedAt: new Date() },
    });

    const { userId } = await registerUserFlow(app, TEST_MSISDN, county!.id, 400);
    await prisma.user.update({
      where: { id: userId },
      data: { whatsappOptedIn: false },
    });

    const accessToken = await loginAccessToken(app, TEST_MSISDN);

    await request(app)
      .post("/v1/enrolments")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ userId, courseId: course!.id })
      .expect(201);

    const started = Date.now();
    const res = await request(app)
      .post("/v1/admin/lessons/dispatch")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ userId, respectWeekdaySchedule: false })
      .expect(200);

    expect(res.body.dispatched).toBe(1);
    expect(res.body.elapsedMs).toBeLessThan(60_000);
    expect(Date.now() - started).toBeLessThan(60_000);
    expect(res.body.results[0].status).toBe("delivered");
    expect(res.body.results[0].channel).toBe("sms");

    const log = await prisma.lessonLog.findFirst({
      where: { userId, deliveredAt: { not: null } },
    });
    expect(log).toBeTruthy();
  });

  it("rejects unauthenticated dispatch", async () => {
    const app = createApp({ NODE_ENV: "development" }, { smsAdapter: null });
    await request(app).post("/v1/admin/lessons/dispatch").send({}).expect(401);
  });
});
