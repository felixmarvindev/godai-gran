import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { prisma } from "./prisma.js";
import { GATE1_MSISDNS, registerUserFlow } from "./test/register-user-flow.js";

const runIntegration = process.env.RUN_INTEGRATION_TESTS === "1";

describe.runIf(runIntegration)("Gate 1 — 10 user registration", () => {
  let countyId: number;

  beforeAll(async () => {
    await prisma.$queryRaw`SELECT 1`;
    await prisma.user.deleteMany({ where: { msisdn: { in: GATE1_MSISDNS } } });
    const county = await prisma.location.findFirst({ where: { level: 1 } });
    if (!county) {
      throw new Error("No counties seeded — run npm run db:seed");
    }
    countyId = county.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { msisdn: { in: GATE1_MSISDNS } } });
  });

  it("registers 10 distinct MSISDNs via OTP flow", async () => {
    // Skip live VasPro HTTP during Gate 1 (still enqueues outbox + marks sent)
    const app = createApp({ NODE_ENV: "development" }, { smsAdapter: null });
    const results = [];

    for (let i = 0; i < GATE1_MSISDNS.length; i++) {
      const msisdn = GATE1_MSISDNS[i]!;
      const result = await registerUserFlow(app, msisdn, countyId, i + 1);
      results.push(result);
    }

    expect(results).toHaveLength(10);
    expect(new Set(results.map((r) => r.msisdn)).size).toBe(10);
    expect(new Set(results.map((r) => r.userId)).size).toBe(10);

    const count = await prisma.user.count({
      where: { msisdn: { in: GATE1_MSISDNS } },
    });
    expect(count).toBe(10);
  }, 60_000);
});
