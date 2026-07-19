import { describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import {
  createAdminRiskQueueRouter,
  escapeCsvCell,
  lastActivityFromScore,
  mapRiskQueueRow,
  riskQueueToCsv,
} from "./admin-risk-queue.js";
import { errorHandler } from "../middleware/error-handler.js";

function buildApp(prisma: PrismaClient, jwtService: JwtService) {
  const app = express();
  app.use(express.json());
  app.use(
    "/v1/admin/risk-queue",
    createAdminRiskQueueRouter({
      prisma,
      jwtService,
      nodeEnv: "test",
    })
  );
  app.use(errorHandler);
  return app;
}

describe("risk queue helpers (S9-04)", () => {
  it("derives last activity from inactive days", () => {
    const scoredAt = new Date("2026-07-19T00:00:00.000Z");
    const last = lastActivityFromScore(scoredAt, 14);
    expect(last?.toISOString()).toBe("2026-07-05T00:00:00.000Z");
  });

  it("maps score row and escapes CSV", () => {
    const item = mapRiskQueueRow({
      id: "score-1",
      enrolmentId: "enr-1",
      userId: "user-1",
      level: "high",
      score: 8,
      signalsJson: { inactiveDays: 14 },
      scoredAt: new Date("2026-07-19T00:00:00.000Z"),
      user: {
        id: "user-1",
        msisdn: "+254711000001",
        fullName: 'Jane "Farmer"',
        status: "active",
        adminNotes: "Called Day 14 — no answer",
        countyId: 1,
        county: { id: 1, name: "Murang'a" },
      },
      enrolment: {
        id: "enr-1",
        status: "active",
        currentWeek: 2,
        currentLesson: 3,
        course: { title: "Commercial Avocado Farming" },
      },
    });

    expect(item).toMatchObject({
      score: 8,
      level: "high",
      countyName: "Murang'a",
      inactiveDays: 14,
      agentNotes: "Called Day 14 — no answer",
    });
    expect(item.lastActivityAt).toBe("2026-07-05T00:00:00.000Z");
    expect(escapeCsvCell('a,"b"')).toBe('"a,""b"""');
    expect(riskQueueToCsv([item])).toContain('Jane ""Farmer""');
    expect(riskQueueToCsv([item])).toContain("Called Day 14");
  });
});

describe("GET /v1/admin/risk-queue (S9-04)", () => {
  const adminJwt = {
    verifyToken: vi.fn().mockResolvedValue({
      sub: "admin-1",
      purpose: "access",
      msisdn: "+254700000099",
      role: "admin",
    }),
  } as unknown as JwtService;

  it("lists ranked at-risk learners with counts", async () => {
    const scoredAt = new Date("2026-07-19T12:00:00.000Z");
    const prisma = {
      engagementRiskScore: {
        count: vi.fn().mockResolvedValue(1),
        findMany: vi.fn().mockResolvedValue([
          {
            id: "score-1",
            enrolmentId: "enr-1",
            userId: "user-1",
            level: "high",
            score: 9,
            signalsJson: { inactiveDays: 21 },
            scoredAt,
            user: {
              id: "user-1",
              msisdn: "+254711000001",
              fullName: "Jane Farmer",
              status: "active",
              adminNotes: null,
              countyId: 1,
              county: { id: 1, name: "Murang'a" },
            },
            enrolment: {
              id: "enr-1",
              status: "active",
              currentWeek: 1,
              currentLesson: 2,
              course: { title: "Commercial Avocado Farming" },
            },
          },
        ]),
        groupBy: vi.fn().mockResolvedValue([
          { level: "high", _count: { _all: 2 } },
          { level: "medium", _count: { _all: 3 } },
          { level: "low", _count: { _all: 10 } },
        ]),
      },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, adminJwt))
      .get("/v1/admin/risk-queue?page=1&pageSize=25")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.total).toBe(1);
    expect(res.body.counts).toEqual({ low: 10, medium: 3, high: 2 });
    expect(res.body.items[0]).toMatchObject({
      fullName: "Jane Farmer",
      level: "high",
      score: 9,
      countyName: "Murang'a",
      inactiveDays: 21,
    });
    expect(prisma.engagementRiskScore.findMany).toHaveBeenCalled();
  });

  it("exports CSV for field coordination", async () => {
    const scoredAt = new Date("2026-07-19T12:00:00.000Z");
    const prisma = {
      engagementRiskScore: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "score-1",
            enrolmentId: "enr-1",
            userId: "user-1",
            level: "medium",
            score: 4,
            signalsJson: { inactiveDays: 7 },
            scoredAt,
            user: {
              id: "user-1",
              msisdn: "+254711000001",
              fullName: "Jane Farmer",
              status: "active",
              adminNotes: "Follow up Fri",
              countyId: 1,
              county: { id: 1, name: "Murang'a" },
            },
            enrolment: {
              id: "enr-1",
              status: "active",
              currentWeek: 2,
              currentLesson: 1,
              course: { title: "Commercial Avocado Farming" },
            },
          },
        ]),
      },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, adminJwt))
      .get("/v1/admin/risk-queue/export?level=medium")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.headers["content-type"]).toMatch(/text\/csv/);
    expect(res.text).toContain("score,level,full_name");
    expect(res.text).toContain("Jane Farmer");
    expect(res.text).toContain("Follow up Fri");
  });
});
