import type { Express } from "express";
import request from "supertest";

/** Existing user: send OTP → verify → access token (purpose=access). */
export async function loginAccessToken(app: Express, msisdn: string): Promise<string> {
  const sendRes = await request(app).post("/v1/auth/send-otp").send({ msisdn }).expect(200);
  const otp = sendRes.body.devOtp as string;
  if (!otp?.match(/^\d{4}$/)) {
    throw new Error(`No devOtp for ${msisdn} — set NODE_ENV=development`);
  }

  const verifyRes = await request(app)
    .post("/v1/auth/verify-otp")
    .send({ msisdn, otp })
    .expect(200);

  return verifyRes.body.token as string;
}
