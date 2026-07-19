import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { AVOCADO_COURSE_SLUG } from "@godai/gran";
import { createApp } from "./app.js";
import { prisma } from "./prisma.js";
import {
  completeUssdRegistrationFlow,
  postUssdWebhook,
  USSD_WEBHOOK_PATH,
} from "./test/ussd-registration-flow.js";
import { completeUssdEnrolmentFlow } from "./test/ussd-enrolment-flow.js";

/** Unique per run to avoid Redis OTP rate-limit residue across test suites. */
const TEST_MSISDN = `+2547${String(Date.now() % 100000000).padStart(8, "0")}`;
const runIntegration = process.env.RUN_INTEGRATION_TESTS === "1";

describe.runIf(runIntegration)("TC-01 / TC-02 USSD registration + enrolment", () => {
  beforeAll(async () => {
    await prisma.$queryRaw`SELECT 1`;
    await prisma.enrolment.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });

    const muranga = await prisma.location.findFirst({
      where: { level: 1, code: "021" },
    });
    if (!muranga) {
      throw new Error("Murang'a county not seeded — run npm run db:seed");
    }

    const course = await prisma.course.findUnique({ where: { slug: AVOCADO_COURSE_SLUG } });
    if (!course || course.status !== "published") {
      throw new Error("Avocado course not published — run npm run db:seed");
    }
  });

  afterAll(async () => {
    await prisma.enrolment.deleteMany({ where: { user: { msisdn: TEST_MSISDN } } });
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });
  });

  it("TC-01: completes 10-screen USSD registration and persists user", async () => {
    const app = createApp({ NODE_ENV: "development" });

    const result = await completeUssdRegistrationFlow(app, {
      msisdn: TEST_MSISDN,
      fullName: "Jane Muranga",
      nationalId: "87654321",
    });

    expect(result.responseText).toMatch(/^END /);
    expect(result.responseText).toContain("Registration complete");

    const user = await prisma.user.findUnique({ where: { msisdn: TEST_MSISDN } });
    expect(user).not.toBeNull();
    expect(user?.fullName).toBe("Jane Muranga");
    expect(user?.nationalId).toMatch(/^v1:/);
    expect(user?.nationalIdHash).toMatch(/^[a-f0-9]{64}$/);
    expect(user?.registrationChannel).toBe("ussd");
    expect(user?.isVerified).toBe(true);
    expect(user?.userType).toBe("smallholder");
    expect(user?.whatsappOptedIn).toBe(true);

    const county = await prisma.location.findUnique({ where: { id: user!.countyId! } });
    expect(county?.code).toBe("021");
    expect(county?.name).toContain("Murang");

    expect(user?.subcountyId).not.toBeNull();
    expect(user?.wardId).not.toBeNull();
  });

  it("TC-15: registered MSISDN skips registration and opens enrolment", async () => {
    const app = createApp({ NODE_ENV: "development" });

    const res = await postUssdWebhook(app, `itc-returning-${randomUUID()}`, TEST_MSISDN, "");

    expect(res.status).toBe(200);
    expect(res.text).toMatch(/^CON /);
    expect(res.text).toMatch(/category|Horticulture/i);
    expect(res.text).not.toContain("Welcome to Godai");

    const count = await prisma.user.count({ where: { msisdn: TEST_MSISDN } });
    expect(count).toBe(1);
  });

  it("TC-02: registered user enrols via USSD and gets active enrolment", async () => {
    const app = createApp({ NODE_ENV: "development" });

    const enrolResult = await completeUssdEnrolmentFlow(app, {
      msisdn: TEST_MSISDN,
      sessionId: `itc-enrol-${randomUUID()}`,
    });

    expect(enrolResult.responseText).toMatch(/^END /);
    expect(enrolResult.responseText).toMatch(/Enrolled/i);

    const user = await prisma.user.findUnique({ where: { msisdn: TEST_MSISDN } });
    const enrolment = await prisma.enrolment.findFirst({
      where: { userId: user!.id, status: "active" },
    });
    expect(enrolment).not.toBeNull();
    expect(enrolment?.currentWeek).toBe(1);
    expect(enrolment?.currentLesson).toBe(1);

    const course = await prisma.course.findUnique({ where: { slug: AVOCADO_COURSE_SLUG } });
    expect(enrolment?.courseId).toBe(course!.id);

    const menu = await postUssdWebhook(app, `itc-menu-${randomUUID()}`, TEST_MSISDN, "");
    expect(menu.status).toBe(200);
    expect(menu.text).toMatch(/^CON /);
    expect(menu.text).toMatch(/GRAN/i);
    expect(menu.text).toMatch(/Week 1/i);
  });

  it("returns CON welcome on first webhook hit", async () => {
    const app = createApp({ NODE_ENV: "development" });
    const freshMsisdn = `+2547${String((Date.now() + 1) % 100000000).padStart(8, "0")}`;

    const res = await postUssdWebhook(app, `itc-smoke-${randomUUID()}`, freshMsisdn, "");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/plain/);
    expect(res.text).toMatch(/^CON /);
    expect(res.text).toContain("Welcome to Godai");
  });
});

describe("USSD webhook route (unit smoke)", () => {
  it("is mounted at expected path", () => {
    expect(USSD_WEBHOOK_PATH).toBe("/v1/webhooks/ussd/africas-talking");
  });
});
