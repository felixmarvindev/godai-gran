import { describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { createAdminUnitEconomicsRouter } from "./admin-unit-economics.js";
import { errorHandler } from "../middleware/error-handler.js";

function buildApp(prisma: PrismaClient, jwtService: JwtService) {
  const app = express();
  app.use(express.json());
  app.use(
    "/v1/admin/unit-economics",
    createAdminUnitEconomicsRouter({
      prisma,
      jwtService,
      nodeEnv: "test",
      rates: { whatsapp: 0.35, sms: 0.8, ussdSession: 1.25 },
    })
  );
  app.use(errorHandler);
  return app;
}

describe("GET /v1/admin/unit-economics (S9-06)", () => {
  const adminJwt = {
    verifyToken: vi.fn().mockResolvedValue({
      sub: "admin-1",
      purpose: "access",
      msisdn: "+254700000099",
      role: "admin",
    }),
  } as unknown as JwtService;

  it("returns messaging and cost metrics", async () => {
    const prisma = {
      notificationOutbox: {
        groupBy: vi.fn().mockResolvedValue([
          { channel: "whatsapp", _count: { _all: 100 } },
          { channel: "sms", _count: { _all: 20 } },
        ]),
        findMany: vi
          .fn()
          .mockResolvedValue([
            { idempotencyKey: "x:sms-fallback" },
            { idempotencyKey: "y:sms-fallback" },
          ]),
        count: vi.fn().mockResolvedValueOnce(5).mockResolvedValueOnce(2).mockResolvedValueOnce(1),
      },
      auditEvent: { count: vi.fn().mockResolvedValue(40) },
      enrolment: { count: vi.fn().mockResolvedValue(10) },
      certificate: { count: vi.fn().mockResolvedValue(2) },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, adminJwt))
      .get("/v1/admin/unit-economics")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.counts.messagesByChannel.whatsapp).toBe(100);
    expect(res.body.counts.smsFallbackCount).toBe(2);
    expect(res.body.counts.ussdSessions).toBe(40);
    expect(res.body.metrics.estimatedCostKes).toBe(101);
    expect(res.body.metrics.costPerCertifiedFarmerKes).toBe(50.5);
    expect(res.body.ratesKes.ussdSession).toBe(1.25);
  });
});
