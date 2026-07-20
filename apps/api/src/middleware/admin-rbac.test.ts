import { describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { createAdminLessonsRouter } from "../routes/admin-lessons.js";
import { createAdminRiskQueueRouter } from "../routes/admin-risk-queue.js";
import { errorHandler } from "./error-handler.js";

describe("requireAdminRole (S8-02)", () => {
  it("returns 403 when learner access token hits /v1/admin/*", async () => {
    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({
        sub: "learner-1",
        msisdn: "+254700000001",
        purpose: "access",
        role: "smallholder",
      }),
    } as unknown as JwtService;

    const prisma = {
      lesson: { findUnique: vi.fn() },
      enrolment: { findMany: vi.fn() },
    } as unknown as PrismaClient;

    const app = express();
    app.use(express.json());
    app.use(
      "/v1/admin/lessons",
      createAdminLessonsRouter({
        prisma,
        jwtService,
        smsAdapter: null,
        allowlistPolicy: { nodeEnv: "test", allowlist: [] },
        nodeEnv: "test",
      })
    );
    app.use(errorHandler);

    const res = await request(app)
      .patch("/v1/admin/lessons/lesson-1")
      .set("Authorization", "Bearer learner-tok")
      .send({ title: "Nope" })
      .expect(403);

    expect(res.body.error.code).toBe("FORBIDDEN");
    expect(res.body.error.message).toMatch(/admin/i);
    expect(prisma.lesson.findUnique).not.toHaveBeenCalled();
  });

  it("returns 403 when field_agent hits full-admin CMS routes (S10-04)", async () => {
    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({
        sub: "agent-1",
        msisdn: "+254700000088",
        purpose: "access",
        role: "field_agent",
      }),
    } as unknown as JwtService;

    const prisma = {
      lesson: { findUnique: vi.fn() },
    } as unknown as PrismaClient;

    const app = express();
    app.use(express.json());
    app.use(
      "/v1/admin/lessons",
      createAdminLessonsRouter({
        prisma,
        jwtService,
        smsAdapter: null,
        allowlistPolicy: { nodeEnv: "test", allowlist: [] },
        nodeEnv: "test",
      })
    );
    app.use(errorHandler);

    await request(app)
      .patch("/v1/admin/lessons/lesson-1")
      .set("Authorization", "Bearer agent-tok")
      .send({ title: "Nope" })
      .expect(403);

    expect(prisma.lesson.findUnique).not.toHaveBeenCalled();
  });

  it("allows admin role through to the handler", async () => {
    const now = new Date("2026-07-19T12:00:00.000Z");
    const row = {
      id: "lesson-1",
      courseId: "course-1",
      weekNumber: 1,
      lessonNumber: 1,
      dayOfWeek: 1,
      verticalId: "farm-ops",
      title: "Intro",
      bodyText: "Body",
      contentType: "text",
      mediaUrl: null,
      ussdScreens: null,
      templateLogicalId: null,
      status: "draft",
      publishedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({
        sub: "admin-1",
        msisdn: "+254700000099",
        purpose: "access",
        role: "admin",
      }),
    } as unknown as JwtService;

    const prisma = {
      lesson: {
        findUnique: vi.fn().mockResolvedValue(row),
        update: vi.fn().mockImplementation(async ({ data }) => ({
          ...row,
          ...data,
          updatedAt: now,
        })),
      },
    } as unknown as PrismaClient;

    const app = express();
    app.use(express.json());
    app.use(
      "/v1/admin/lessons",
      createAdminLessonsRouter({
        prisma,
        jwtService,
        smsAdapter: null,
        allowlistPolicy: { nodeEnv: "test", allowlist: [] },
        nodeEnv: "test",
      })
    );
    app.use(errorHandler);

    await request(app)
      .patch("/v1/admin/lessons/lesson-1")
      .set("Authorization", "Bearer admin-tok")
      .send({ title: "Updated" })
      .expect(200);

    expect(prisma.lesson.update).toHaveBeenCalled();
  });
});

describe("requireConsoleRole cohort scope (S10-04)", () => {
  it("scopes risk queue to assigned learners for field_agent", async () => {
    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({
        sub: "agent-1",
        msisdn: "+254700000088",
        purpose: "access",
        role: "field_agent",
      }),
    } as unknown as JwtService;

    const prisma = {
      agentLearner: {
        findMany: vi.fn().mockResolvedValue([{ learnerId: "learner-1" }]),
      },
      engagementRiskScore: {
        count: vi.fn().mockResolvedValue(0),
        findMany: vi.fn().mockResolvedValue([]),
        groupBy: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaClient;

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

    await request(app)
      .get("/v1/admin/risk-queue")
      .set("Authorization", "Bearer agent-tok")
      .expect(200);

    expect(prisma.agentLearner.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { agentId: "agent-1", active: true },
      })
    );
    expect(prisma.engagementRiskScore.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: { in: ["learner-1"] },
        }),
      })
    );
  });
});
