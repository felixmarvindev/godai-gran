import { describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { createAdminUsersRouter } from "./admin-users.js";
import { errorHandler } from "../middleware/error-handler.js";

function buildApp(prisma: PrismaClient, jwtService: JwtService) {
  const app = express();
  app.use(express.json());
  app.use(
    "/v1/admin/users",
    createAdminUsersRouter({
      prisma,
      jwtService,
      nodeEnv: "test",
    })
  );
  app.use(errorHandler);
  return app;
}

describe("GET /v1/admin/users/:userId/consents (S8-05)", () => {
  it("returns consent ledger for admin", async () => {
    const grantedAt = new Date("2026-07-19T10:00:00.000Z");
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({ id: "user-1" }),
      },
      consentLog: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "c1",
            consentType: "registration",
            policyVersion: "2026-07-01",
            channel: "ussd",
            grantedAt,
          },
          {
            id: "c2",
            consentType: "whatsapp",
            policyVersion: "2026-07-01",
            channel: "ussd",
            grantedAt,
          },
        ]),
      },
    } as unknown as PrismaClient;

    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({
        sub: "admin-1",
        purpose: "access",
        msisdn: "+254700000099",
        role: "admin",
      }),
    } as unknown as JwtService;

    const res = await request(buildApp(prisma, jwtService))
      .get("/v1/admin/users/user-1/consents")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.userId).toBe("user-1");
    expect(res.body.consents).toHaveLength(2);
    expect(res.body.consents[0]).toMatchObject({
      consentType: "registration",
      policyVersion: "2026-07-01",
      channel: "ussd",
    });
  });

  it("returns 403 for learner token", async () => {
    const prisma = {
      user: { findUnique: vi.fn() },
      consentLog: { findMany: vi.fn() },
    } as unknown as PrismaClient;

    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({
        sub: "learner-1",
        purpose: "access",
        msisdn: "+254712345678",
        role: "smallholder",
      }),
    } as unknown as JwtService;

    await request(buildApp(prisma, jwtService))
      .get("/v1/admin/users/user-1/consents")
      .set("Authorization", "Bearer tok")
      .expect(403);

    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("returns 404 when user missing", async () => {
    const prisma = {
      user: { findUnique: vi.fn().mockResolvedValue(null) },
      consentLog: { findMany: vi.fn() },
    } as unknown as PrismaClient;

    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({
        sub: "admin-1",
        purpose: "access",
        msisdn: "+254700000099",
        role: "admin",
      }),
    } as unknown as JwtService;

    await request(buildApp(prisma, jwtService))
      .get("/v1/admin/users/missing/consents")
      .set("Authorization", "Bearer tok")
      .expect(404);
  });
});
