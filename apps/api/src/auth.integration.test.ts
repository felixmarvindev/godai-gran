import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app.js";
import { prisma } from "./prisma.js";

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

    const sendRes = await request(app)
      .post("/v1/auth/send-otp")
      .send({ msisdn: TEST_MSISDN })
      .expect(200);

    const otp = sendRes.body.devOtp as string;
    expect(otp).toMatch(/^\d{4}$/);

    const verifyRes = await request(app)
      .post("/v1/auth/verify-otp")
      .send({ msisdn: TEST_MSISDN, otp })
      .expect(200);

    const token = verifyRes.body.token as string;
    expect(token).toBeTruthy();

    const county = await prisma.location.findFirst({ where: { level: 1 } });
    expect(county).toBeTruthy();

    const registerRes = await request(app)
      .post("/v1/users/register")
      .set("Authorization", `Bearer ${token}`)
      .send({
        msisdn: TEST_MSISDN,
        fullName: "Integration Test User",
        nationalId: "99999999",
        countyId: county!.id,
        userType: "smallholder",
        registrationChannel: "web",
      })
      .expect(201);

    expect(registerRes.body.msisdn).toBe(TEST_MSISDN);
    expect(registerRes.body.isVerified).toBe(true);

    const profileRes = await request(app)
      .get(`/v1/users/${encodeURIComponent(TEST_MSISDN)}`)
      .expect(200);

    expect(profileRes.body.id).toBe(registerRes.body.id);
  });
});
