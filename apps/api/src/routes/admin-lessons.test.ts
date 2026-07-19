import { describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { createAdminLessonsRouter } from "./admin-lessons.js";
import { errorHandler } from "../middleware/error-handler.js";

const now = new Date("2026-07-12T12:00:00.000Z");

function lessonRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "lesson-1",
    courseId: "course-1",
    weekNumber: 1,
    lessonNumber: 1,
    dayOfWeek: 1,
    verticalId: "farm-ops",
    title: "Intro",
    bodyText: "Short stub body for pilot.",
    contentType: "text",
    mediaUrl: null,
    ussdScreens: null,
    templateLogicalId: null,
    status: "draft",
    publishedAt: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("createAdminLessonsRouter production gate", () => {
  it("requires x-lesson-dispatch-key in production", async () => {
    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({
        sub: "user-1",
        purpose: "access",
        msisdn: "+254700000001",
        role: "admin",
      }),
    } as unknown as JwtService;

    const prisma = {
      enrolment: {
        findMany: vi.fn(),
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
        allowlistPolicy: { nodeEnv: "production", allowlist: [] },
        nodeEnv: "production",
        dispatchKey: "secret-key",
      })
    );
    app.use(
      (err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
        void next;
        const status = (err as { statusCode?: number }).statusCode ?? 500;
        res.status(status).json({ error: { message: (err as Error).message } });
      }
    );

    await request(app)
      .post("/v1/admin/lessons/dispatch")
      .set("Authorization", "Bearer tok")
      .send({ userId: "11111111-1111-1111-1111-111111111111" })
      .expect(401);

    await request(app)
      .post("/v1/admin/lessons/dispatch")
      .set("Authorization", "Bearer tok")
      .set("x-lesson-dispatch-key", "wrong")
      .send({ userId: "11111111-1111-1111-1111-111111111111" })
      .expect(401);
  });
});

describe("admin lesson patch + publish (S6-12)", () => {
  it("patches title and publishes with allowShort", async () => {
    const row = lessonRow();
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

    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({
        sub: "admin-1",
        purpose: "access",
        msisdn: "+254700000099",
        role: "admin",
      }),
    } as unknown as JwtService;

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

    const patched = await request(app)
      .patch("/v1/admin/lessons/lesson-1")
      .set("Authorization", "Bearer tok")
      .send({ title: "Updated intro" })
      .expect(200);
    expect(patched.body.lesson.title).toBe("Updated intro");

    const published = await request(app)
      .post("/v1/admin/lessons/lesson-1/publish")
      .set("Authorization", "Bearer tok")
      .send({ allowShort: true })
      .expect(200);
    expect(published.body.lesson.status).toBe("published");
    expect(published.body.lesson.ussdScreenCount).toBeGreaterThan(0);
  });

  it("lists lessons for admin (S8-11)", async () => {
    const prisma = {
      lesson: {
        findMany: vi.fn().mockResolvedValue([
          lessonRow({
            bodyText: Array.from({ length: 180 }, () => "word").join(" "),
          }),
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
      .get("/v1/admin/lessons?weekNumber=1")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.lessons).toHaveLength(1);
    expect(res.body.lessons[0].wordCount).toBe(180);
    expect(res.body.lessons[0].title).toBe("Intro");
  });

  it("expands stub into draft within word band (S8-12)", async () => {
    const row = lessonRow();
    const prisma = {
      lesson: {
        findUnique: vi.fn().mockResolvedValue(row),
        update: vi.fn().mockImplementation(async ({ data }) => ({
          ...row,
          ...data,
          status: "draft",
          updatedAt: now,
        })),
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
        llmClient: null,
      })
    );
    app.use(errorHandler);

    const res = await request(app)
      .post("/v1/admin/lessons/lesson-1/expand")
      .set("Authorization", "Bearer tok")
      .send({})
      .expect(200);

    expect(res.body.expansion.provider).toBe("deterministic");
    expect(res.body.lesson.wordCount).toBeGreaterThanOrEqual(160);
    expect(res.body.lesson.wordCount).toBeLessThanOrEqual(300);
    expect(res.body.lesson.bodyText.length).toBeGreaterThan(100);
    expect(prisma.lesson.update).toHaveBeenCalled();
  });
});
