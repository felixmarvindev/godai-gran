import type { Express } from "express";
import request from "supertest";

export function gate1Msisdn(index: number): string {
  if (index < 1 || index > 10) {
    throw new Error("Gate 1 index must be 1–10");
  }
  return `+2547120000${String(index).padStart(2, "0")}`;
}

export const GATE1_MSISDNS = Array.from({ length: 10 }, (_, i) => gate1Msisdn(i + 1));

export interface RegisterUserFlowResult {
  msisdn: string;
  userId: string;
  /** Access JWT after registration (S8-03 profile lookup). */
  accessToken: string;
}

/** Full Sprint 1 auth path for Gate 1 sign-off */
export async function registerUserFlow(
  app: Express,
  msisdn: string,
  countyId: number,
  index: number
): Promise<RegisterUserFlowResult> {
  const sendRes = await request(app).post("/v1/auth/send-otp").send({ msisdn }).expect(200);

  const otp = sendRes.body.devOtp as string;
  if (!otp?.match(/^\d{4}$/)) {
    throw new Error(`No devOtp for ${msisdn} — set NODE_ENV=development`);
  }

  const verifyRes = await request(app)
    .post("/v1/auth/verify-otp")
    .send({ msisdn, otp })
    .expect(200);

  const token = verifyRes.body.token as string;

  const registerRes = await request(app)
    .post("/v1/users/register")
    .set("Authorization", `Bearer ${token}`)
    .send({
      msisdn,
      fullName: `Gate 1 User ${index}`,
      nationalId: `G1${String(index).padStart(6, "0")}`,
      countyId,
      userType: "smallholder",
      registrationChannel: "web",
    })
    .expect(201);

  // Re-verify OTP for access JWT (S8-03 — profile lookup requires access token)
  const sendAccess = await request(app).post("/v1/auth/send-otp").send({ msisdn }).expect(200);
  const accessOtp = sendAccess.body.devOtp as string;
  const accessVerify = await request(app)
    .post("/v1/auth/verify-otp")
    .send({ msisdn, otp: accessOtp })
    .expect(200);
  const accessToken = accessVerify.body.token as string;

  await request(app)
    .get(`/v1/users/${encodeURIComponent(msisdn)}`)
    .set("Authorization", `Bearer ${accessToken}`)
    .expect(200);

  return { msisdn, userId: registerRes.body.id as string, accessToken };
}
