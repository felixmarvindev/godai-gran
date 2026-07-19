import { describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { createAdminCertificateVerificationsRouter } from "./admin-certificate-verifications.js";
import { errorHandler } from "../middleware/error-handler.js";

function buildApp(prisma: PrismaClient, jwtService: JwtService) {
  const app = express();
  app.use(
    "/v1/admin/certificate-verifications",
    createAdminCertificateVerificationsRouter({
      prisma,
      jwtService,
      nodeEnv: "test",
    })
  );
  app.use(errorHandler);
  return app;
}

describe("GET /v1/admin/certificate-verifications (S9-09)", () => {
  it("requires auth", async () => {
    const prisma = {} as unknown as PrismaClient;
    const jwtService = { verifyToken: vi.fn() } as unknown as JwtService;
    const app = buildApp(prisma, jwtService);
    await request(app).get("/v1/admin/certificate-verifications").expect(401);
  });

  it("returns aggregated verify analytics", async () => {
    const prisma = {
      auditEvent: {
        findMany: vi.fn().mockResolvedValue([
          {
            createdAt: new Date("2026-07-20T12:00:00.000Z"),
            payloadJson: {
              payload: {
                certificateCode: "GRAN-AVO-A",
                courseId: "course-1",
                source: "qr",
                found: true,
              },
            },
          },
        ]),
      },
      course: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ id: "course-1", title: "Commercial Avocado Farming" }]),
      },
    } as unknown as PrismaClient;

    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({
        sub: "admin-1",
        purpose: "access",
        role: "admin",
      }),
    } as unknown as JwtService;

    const app = buildApp(prisma, jwtService);
    const res = await request(app)
      .get("/v1/admin/certificate-verifications")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.totals.all).toBe(1);
    expect(res.body.totals.bySource.qr).toBe(1);
    expect(res.body.byCourse[0].courseTitle).toBe("Commercial Avocado Farming");
  });
});
