import { randomUUID } from "node:crypto";
import type { Express } from "express";
import { postUssdWebhook } from "./ussd-registration-flow.js";

export interface UssdEnrolmentFlowResult {
  sessionId: string;
  msisdn: string;
  responseText: string;
}

function appendSegment(text: string, segment: string): string {
  return text === "" ? segment : `${text}*${segment}`;
}

/**
 * Drive TC-02 enrolment for an already-registered MSISDN.
 * Assumes: user exists, no active enrolment, avocado course published under Horticulture.
 */
export async function completeUssdEnrolmentFlow(
  app: Express,
  input: {
    msisdn: string;
    sessionId?: string;
    /** Category menu option (default 1 = Horticulture) */
    categoryOption?: string;
    /** Course menu option (default 1) */
    courseOption?: string;
  }
): Promise<UssdEnrolmentFlowResult> {
  const sessionId = input.sessionId ?? `itc-enrol-${randomUUID()}`;
  const msisdn = input.msisdn;
  const categoryOption = input.categoryOption ?? "1";
  const courseOption = input.courseOption ?? "1";

  let text = "";

  const welcome = await postUssdWebhook(app, sessionId, msisdn, text);
  if (welcome.status !== 200 || !welcome.text.startsWith("CON ")) {
    throw new Error(`USSD enrolment welcome failed: ${welcome.text}`);
  }
  if (!/category|course|Horticulture/i.test(welcome.text)) {
    throw new Error(`Expected enrolment category menu, got: ${welcome.text}`);
  }

  text = appendSegment(text, categoryOption);
  const courses = await postUssdWebhook(app, sessionId, msisdn, text);
  if (courses.status !== 200 || !courses.text.startsWith("CON ")) {
    throw new Error(`USSD course list failed: ${courses.text}`);
  }

  text = appendSegment(text, courseOption);
  const detail = await postUssdWebhook(app, sessionId, msisdn, text);
  if (detail.status !== 200 || !detail.text.startsWith("CON ")) {
    throw new Error(`USSD course detail failed: ${detail.text}`);
  }
  if (!/Enrol/i.test(detail.text)) {
    throw new Error(`Expected Enrol Now prompt, got: ${detail.text}`);
  }

  text = appendSegment(text, "1");
  const done = await postUssdWebhook(app, sessionId, msisdn, text);
  if (done.status !== 200) {
    throw new Error(`USSD enrol failed (${done.status}): ${done.text}`);
  }
  if (!done.text.startsWith("END ")) {
    throw new Error(`Expected END after enrol, got: ${done.text}`);
  }

  return {
    sessionId,
    msisdn,
    responseText: done.text,
  };
}
