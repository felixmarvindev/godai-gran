import { randomUUID } from "node:crypto";
import type { Express } from "express";
import request from "supertest";

export const USSD_WEBHOOK_PATH = "/v1/webhooks/ussd/africas-talking";

export interface UssdRegistrationFlowInput {
  msisdn: string;
  fullName?: string;
  nationalId?: string;
  countyInput?: string;
  subcountyInput?: string;
  wardInput?: string;
  userTypeOption?: string;
  channelOption?: string;
  sessionId?: string;
}

export interface UssdRegistrationFlowResult {
  sessionId: string;
  msisdn: string;
  finalText: string;
  responseText: string;
}

function appendSegment(text: string, segment: string): string {
  return text === "" ? segment : `${text}*${segment}`;
}

/** POST Africa's Talking USSD webhook (form-urlencoded). */
export async function postUssdWebhook(
  app: Express,
  sessionId: string,
  msisdn: string,
  text: string
) {
  return request(app).post(USSD_WEBHOOK_PATH).type("form").send({
    sessionId,
    phoneNumber: msisdn,
    serviceCode: "*384#",
    text,
  });
}

/** Drive TC-01 registration screens 1–10 via simulated AT cumulative input. */
export async function completeUssdRegistrationFlow(
  app: Express,
  input: UssdRegistrationFlowInput
): Promise<UssdRegistrationFlowResult> {
  const sessionId = input.sessionId ?? `itc-${randomUUID()}`;
  const msisdn = input.msisdn;

  const segments = [
    "1",
    input.fullName ?? "USSD Test User",
    input.nationalId ?? "12345678",
    input.countyInput ?? "21",
    "1",
    input.subcountyInput ?? "kandara",
    "1",
    input.wardInput ?? "muruka",
    "1",
    input.userTypeOption ?? "1",
    input.channelOption ?? "1",
  ];

  let text = "";

  const welcomeRes = await postUssdWebhook(app, sessionId, msisdn, text);
  if (welcomeRes.status !== 200 || !welcomeRes.text.startsWith("CON ")) {
    throw new Error(`USSD welcome failed: ${welcomeRes.text}`);
  }

  for (const segment of segments) {
    text = appendSegment(text, segment);
    const res = await postUssdWebhook(app, sessionId, msisdn, text);
    if (res.status !== 200) {
      throw new Error(`USSD step failed (${res.status}): ${text} → ${res.text}`);
    }
    if (!res.text.startsWith("CON ")) {
      throw new Error(`Unexpected END before OTP step: ${text} → ${res.text}`);
    }
  }

  // Screen 9: empty new segment triggers OTP send inside USSD handler.
  await postUssdWebhook(app, sessionId, msisdn, text);

  const sendOtpRes = await request(app).post("/v1/auth/send-otp").send({ msisdn }).expect(200);
  const otp = sendOtpRes.body.devOtp as string;
  if (!otp?.match(/^\d{4}$/)) {
    throw new Error(`No devOtp for ${msisdn} — set NODE_ENV=development`);
  }

  const finalText = appendSegment(text, otp);
  const finalRes = await postUssdWebhook(app, sessionId, msisdn, finalText);
  if (finalRes.status !== 200) {
    throw new Error(`USSD OTP step failed (${finalRes.status}): ${finalRes.text}`);
  }

  return {
    sessionId,
    msisdn,
    finalText,
    responseText: finalRes.text,
  };
}
