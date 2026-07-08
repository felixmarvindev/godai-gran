import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { prisma } from "./prisma.js";
import {
  completeUssdRegistrationFlow,
  postUssdWebhook,
  USSD_WEBHOOK_PATH,
} from "./test/ussd-registration-flow.js";

const TEST_MSISDN = "+254712000200";
const runIntegration = process.env.RUN_INTEGRATION_TESTS === "1";

describe.runIf(runIntegration)("TC-01 USSD registration integration", () => {
  beforeAll(async () => {
    await prisma.$queryRaw`SELECT 1`;
    await prisma.user.deleteMany({ where: { msisdn: TEST_MSISDN } });

    const muranga = await prisma.location.findFirst({
      where: { level: 1, code: "021" },
    });
    if (!muranga) {
      throw new Error("Murang'a county not seeded — run npm run db:seed");
    }
  });

  afterAll(async () => {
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
    expect(user?.nationalId).toBe("87654321");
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

  it("TC-13: duplicate MSISDN registration returns END error", async () => {
    const app = createApp({ NODE_ENV: "development" });

    const duplicateAttempt = await completeUssdRegistrationFlow(app, {
      msisdn: TEST_MSISDN,
      fullName: "Another Name",
      nationalId: "11223344",
      sessionId: "itc-dup-2",
    });

    expect(duplicateAttempt.responseText).toMatch(/^END /);
    expect(duplicateAttempt.responseText).toContain("already registered");

    const count = await prisma.user.count({ where: { msisdn: TEST_MSISDN } });
    expect(count).toBe(1);
  });

  it("returns CON welcome on first webhook hit", async () => {
    const app = createApp({ NODE_ENV: "development" });

    const res = await postUssdWebhook(app, "itc-smoke", "+254712000201", "");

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
