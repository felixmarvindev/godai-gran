/**
 * Sprint 4 / Gate 2 automated suite (S4-13).
 * TC-03 dispatch delivered_at | TC-04 confirm read | TC-05 USSD pull | TC-19 SMS route | Gate 2 <60s
 *
 * Run: npm run test:lessons
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { AVOCADO_COURSE_SLUG } from "@godai/gran";
import { META_WHATSAPP_PROVIDER_ID, sampleMetaTextWebhook } from "@godai/channels";
import { createApp } from "./app.js";
import { prisma } from "./prisma.js";
import { loginAccessToken } from "./test/login-access-token.js";
import { registerUserFlow } from "./test/register-user-flow.js";
import { postUssdWebhook } from "./test/ussd-registration-flow.js";

const TEST_MSISDN = `+2547${String((Date.now() + 913) % 100000000).padStart(8, "0")}`;
const WHATSAPP_WEBHOOK_PATH = "/v1/webhooks/whatsapp/meta";
const runIntegration = process.env.RUN_INTEGRATION_TESTS === "1";

describe.runIf(runIntegration)("Gate 2 / TC-03 TC-04 TC-05 TC-19 (S4-13)", () => {
  let userId: string;
  let accessToken: string;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    await prisma.$queryRaw`SELECT 1`;
    await prisma.lessonLog.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.enrolment.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.webhookEvent.deleteMany({
      where: {
        providerId: META_WHATSAPP_PROVIDER_ID,
        idempotencyKey: { startsWith: "wamid.gate2." },
      },
    });
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });

    app = createApp({ NODE_ENV: "development" }, { smsAdapter: null });

    const county = await prisma.location.findFirst({ where: { level: 1 } });
    expect(county).toBeTruthy();

    const course = await prisma.course.findUnique({ where: { slug: AVOCADO_COURSE_SLUG } });
    expect(course).toBeTruthy();

    await prisma.lesson.updateMany({
      where: { courseId: course!.id, lessonNumber: 1 },
      data: {
        status: "published",
        publishedAt: new Date(),
        bodyText:
          "Welcome to GRAN Avocado Training! Learn how to improve quality, increase profits, access markets and grow your avocado business with daily lessons.",
      },
    });

    const registered = await registerUserFlow(app, TEST_MSISDN, county!.id, 500);
    userId = registered.userId;

    // TC-19: SMS-preferred (not WhatsApp)
    await prisma.user.update({
      where: { id: userId },
      data: { whatsappOptedIn: false },
    });

    accessToken = await loginAccessToken(app, TEST_MSISDN);

    await request(app)
      .post("/v1/enrolments")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ userId, courseId: course!.id })
      .expect(201);
  });

  afterAll(async () => {
    await prisma.lessonLog.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.enrolment.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.webhookEvent.deleteMany({
      where: {
        providerId: META_WHATSAPP_PROVIDER_ID,
        idempotencyKey: { startsWith: "wamid.gate2." },
      },
    });
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });
  });

  it("TC-03 + TC-19 + Gate 2: dispatch sets delivered_at via SMS within 60s", async () => {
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
      orderBy: { deliveredAt: "desc" },
    });
    expect(log).toBeTruthy();
    expect(log!.channel).toBe("sms");
    expect(log!.readConfirmedAt).toBeNull();
  });

  it("TC-04: inbound keyword 1 sets read_confirmed_at", async () => {
    const before = await prisma.lessonLog.findFirst({
      where: { userId, deliveredAt: { not: null } },
      orderBy: { deliveredAt: "desc" },
    });
    expect(before).toBeTruthy();
    expect(before!.readConfirmedAt).toBeNull();

    const digits = TEST_MSISDN.replace(/\D/g, "");
    const wamid = `wamid.gate2.${randomUUID()}`;
    const payload = sampleMetaTextWebhook({
      wamid,
      from: digits,
      body: "1",
    });

    await request(app).post(WHATSAPP_WEBHOOK_PATH).send(payload).expect(200);

    const after = await prisma.lessonLog.findUnique({ where: { id: before!.id } });
    expect(after?.readConfirmedAt).toBeTruthy();
  });

  it("TC-05: USSD Read Today's Lesson paginates ≤5 screens", async () => {
    // Clear confirm so last screen still offers Confirm read (optional for TC-05)
    await prisma.lessonLog.updateMany({
      where: { userId },
      data: { readConfirmedAt: null },
    });

    const sessionId = `itc-gate2-lesson-${randomUUID()}`;
    const menu = await postUssdWebhook(app, sessionId, TEST_MSISDN, "");
    expect(menu.status).toBe(200);
    expect(menu.text).toMatch(/^CON /);
    expect(menu.text).toMatch(/Read Today's Lesson/i);

    const page1 = await postUssdWebhook(app, sessionId, TEST_MSISDN, "1");
    expect(page1.status).toBe(200);
    expect(page1.text).toMatch(/^CON /);
    expect(page1.text).toMatch(/^CON W\d+D\d+/);
    expect(page1.text.length).toBeLessThanOrEqual(182 + 4); // CON + space + ≤182 body
    // Strip CON prefix for body length check
    const body1 = page1.text.replace(/^CON\s?/, "");
    expect(body1.length).toBeLessThanOrEqual(182);

    const hasContinue = /1\.\s*Continue/i.test(page1.text);
    const hasConfirm = /1\.\s*Confirm read/i.test(page1.text);
    expect(hasContinue || hasConfirm).toBe(true);

    if (hasContinue) {
      let text = "1";
      let screens = 1;
      let last = page1.text;
      while (/1\.\s*Continue/i.test(last) && screens < 6) {
        text = `${text}*1`;
        const next = await postUssdWebhook(app, sessionId, TEST_MSISDN, text);
        expect(next.status).toBe(200);
        expect(next.text).toMatch(/^CON /);
        const body = next.text.replace(/^CON\s?/, "");
        expect(body.length).toBeLessThanOrEqual(182);
        last = next.text;
        screens += 1;
      }
      expect(screens).toBeLessThanOrEqual(5);
      expect(last).toMatch(/Confirm read/i);
    }
  });
});
