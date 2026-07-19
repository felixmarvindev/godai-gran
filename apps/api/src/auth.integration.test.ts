import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app.js";
import { prisma } from "./prisma.js";
import { registerUserFlow } from "./test/register-user-flow.js";

const TEST_MSISDN = "+254712000099";
const runIntegration = process.env.RUN_INTEGRATION_TESTS === "1";

describe.runIf(runIntegration)("auth registration flow", () => {
  beforeAll(async () => {
    await prisma.$queryRaw`SELECT 1`;
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });
  });

  it("send-otp → verify-otp → register → get profile", async () => {
    const app = createApp({ NODE_ENV: "development" });

    const county = await prisma.location.findFirst({ where: { level: 1 } });
    expect(county).toBeTruthy();

    const result = await registerUserFlow(app, TEST_MSISDN, county!.id, 99);

    expect(result.msisdn).toBe(TEST_MSISDN);

    const profileRes = await request(app)
      .get(`/v1/users/${encodeURIComponent(TEST_MSISDN)}`)
      .set("Authorization", `Bearer ${result.accessToken}`)
      .expect(200);

    expect(profileRes.body.id).toBe(result.userId);
  });
});
