import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { AVOCADO_COURSE_SLUG } from "@godai/gran";
import { createApp } from "./app.js";
import { prisma } from "./prisma.js";
import { loginAccessToken } from "./test/login-access-token.js";
import { registerUserFlow } from "./test/register-user-flow.js";

const TEST_MSISDN = `+2547${String((Date.now() + 300) % 100000000).padStart(8, "0")}`;
const runIntegration = process.env.RUN_INTEGRATION_TESTS === "1";

describe.runIf(runIntegration)("enrolment API", () => {
  beforeAll(async () => {
    await prisma.$queryRaw`SELECT 1`;
    await prisma.enrolment.deleteMany({
      where: { user: { msisdn: TEST_MSISDN } },
    });
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });
  });

  afterAll(async () => {
    await prisma.enrolment.deleteMany({
      where: { user: { msisdn: TEST_MSISDN } },
    });
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });
  });

  it("POST /v1/enrolments creates active enrolment; GET returns it", async () => {
    const app = createApp({ NODE_ENV: "development" });

    const county = await prisma.location.findFirst({ where: { level: 1 } });
    expect(county).toBeTruthy();

    const course = await prisma.course.findUnique({ where: { slug: AVOCADO_COURSE_SLUG } });
    expect(course).toBeTruthy();
    expect(course!.status).toBe("published");

    const { userId } = await registerUserFlow(app, TEST_MSISDN, county!.id, 300);
    const accessToken = await loginAccessToken(app, TEST_MSISDN);

    const createRes = await request(app)
      .post("/v1/enrolments")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ userId, courseId: course!.id })
      .expect(201);

    expect(createRes.body.userId).toBe(userId);
    expect(createRes.body.courseId).toBe(course!.id);
    expect(createRes.body.status).toBe("active");
    expect(createRes.body.currentWeek).toBe(1);
    expect(createRes.body.currentLesson).toBe(1);

    const getRes = await request(app)
      .get(`/v1/enrolments/${userId}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);

    expect(getRes.body.id).toBe(createRes.body.id);

    await request(app)
      .post("/v1/enrolments")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ userId, courseId: course!.id })
      .expect(409);
  });
});
