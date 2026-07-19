import { describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { createAdminQuizzesRouter } from "./admin-quizzes.js";
import { errorHandler } from "../middleware/error-handler.js";

function buildApp(prisma: PrismaClient, jwtService: JwtService) {
  const app = express();
  app.use(express.json());
  app.use(
    "/v1/admin/quizzes",
    createAdminQuizzesRouter({
      prisma,
      jwtService,
      nodeEnv: "test",
    })
  );
  app.use(errorHandler);
  return app;
}

describe("admin quizzes blocked + question patch (S6-11/S6-12)", () => {
  const userId = "11111111-1111-1111-1111-111111111111";
  const courseId = "22222222-2222-2222-2222-222222222222";
  const quizId = "33333333-3333-3333-3333-333333333333";
  const questionId = "44444444-4444-4444-4444-444444444444";

  const jwtService = {
    verifyToken: vi.fn().mockResolvedValue({
      sub: "admin-1",
      purpose: "access",
      msisdn: "+254700000099",
      role: "admin",
    }),
  } as unknown as JwtService;

  it("lists blocked learners", async () => {
    const prisma = {
      quiz: {
        findMany: vi.fn().mockResolvedValue([{ id: quizId, courseId, weekNumber: 2 }]),
      },
      quizAttempt: {
        findMany: vi.fn().mockResolvedValue([
          { userId, quizId, passed: false },
          { userId, quizId, passed: false },
        ]),
      },
      user: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ id: userId, msisdn: "+254711000001", fullName: "Jane Farmer" }]),
      },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, jwtService))
      .get("/v1/admin/quizzes/blocked?weekNumber=2")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.blocked).toHaveLength(1);
    expect(res.body.blocked[0]).toMatchObject({
      userId,
      weekNumber: 2,
      attemptCount: 2,
    });
    expect(res.body.blocked[0].message).toContain("Week 2");
  });

  it("notifies blocked learner via SMS outbox flush", async () => {
    const outboxRows: Array<Record<string, unknown>> = [];
    const prisma = {
      quiz: {
        findMany: vi.fn().mockResolvedValue([{ id: quizId, courseId, weekNumber: 2 }]),
      },
      quizAttempt: {
        findMany: vi.fn().mockResolvedValue([
          { userId, quizId, passed: false },
          { userId, quizId, passed: false },
        ]),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue({
          msisdn: "+254711000001",
          fullName: "Jane Farmer",
          whatsappOptedIn: false,
        }),
      },
      notificationOutbox: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          const row = { id: `outbox-${outboxRows.length + 1}`, status: "pending", ...data };
          outboxRows.push(row);
          return row;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          if (where.id) return outboxRows.find((r) => r.id === where.id) ?? null;
          return null;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          const row = outboxRows.find((r) => r.id === where.id);
          if (row && data.status) row.status = data.status;
          return row;
        }),
      },
      notificationDlq: { create: vi.fn() },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
    } as unknown as PrismaClient;

    const smsAdapter = {
      send: vi.fn().mockResolvedValue({ providerMessageId: "m1" }),
    };

    const app = express();
    app.use(express.json());
    app.use(
      "/v1/admin/quizzes",
      createAdminQuizzesRouter({
        prisma,
        jwtService,
        nodeEnv: "test",
        smsAdapter: smsAdapter as never,
        allowlistPolicy: { nodeEnv: "test", allowlist: ["+254711000001"] },
      })
    );
    app.use(errorHandler);

    const res = await request(app)
      .post("/v1/admin/quizzes/blocked/notify")
      .set("Authorization", "Bearer tok")
      .send({ userId, weekNumber: 2 })
      .expect(200);

    expect(res.body.notified).toBe(1);
    expect(res.body.results[0].status).toBe("sent");
    expect(res.body.results[0].channel).toBe("sms");
    expect(res.body.results[0].outboxId).toBe("outbox-1");
    expect(smsAdapter.send).toHaveBeenCalledOnce();
  });

  it("patches quiz question options", async () => {
    const now = new Date("2026-07-12T12:00:00.000Z");
    const prisma = {
      quiz: {
        findUnique: vi.fn().mockResolvedValue({
          id: quizId,
          courseId,
          weekNumber: 2,
          createdAt: now,
          updatedAt: now,
        }),
      },
      quizQuestion: {
        findUnique: vi.fn().mockResolvedValue({
          id: questionId,
          quizId,
          position: 1,
          prompt: "Old?",
          options: [{ label: "A", text: "One", is_correct: true }],
          createdAt: now,
          updatedAt: now,
        }),
        update: vi.fn().mockImplementation(async ({ data }) => ({
          id: questionId,
          quizId,
          position: 1,
          prompt: data.prompt ?? "Old?",
          options: data.options,
          createdAt: now,
          updatedAt: now,
        })),
      },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-review" }) },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, jwtService))
      .patch(`/v1/admin/quizzes/questions/${questionId}`)
      .set("Authorization", "Bearer tok")
      .send({
        prompt: "New prompt?",
        options: [
          { label: "A", text: "Yes", isCorrect: true },
          { label: "B", text: "No", isCorrect: false },
        ],
      })
      .expect(200);

    expect(res.body.question.prompt).toBe("New prompt?");
    expect(res.body.question.options).toHaveLength(2);
    expect(res.body.question.options[0].isCorrect).toBe(true);
    expect(res.body.review.edited).toBe(true);
    expect(prisma.auditEvent.create).toHaveBeenCalled();
  });

  it("generates week MCQs into existing slots (S8-13)", async () => {
    const now = new Date("2026-07-12T12:00:00.000Z");
    const slots = [1, 2, 3, 4, 5].map((position) => ({
      id: `q-${position}`,
      quizId,
      position,
      prompt: `stub ${position}`,
      options: [{ label: "A", text: "x", is_correct: true }],
      createdAt: now,
      updatedAt: now,
    }));

    const prisma = {
      course: {
        findUnique: vi.fn().mockResolvedValue({ id: courseId }),
      },
      quiz: {
        findUnique: vi.fn().mockResolvedValue({
          id: quizId,
          courseId,
          weekNumber: 1,
          createdAt: now,
          updatedAt: now,
        }),
      },
      quizQuestion: {
        findMany: vi.fn().mockResolvedValue(slots),
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          return slots.find((s) => s.id === where.id) ?? null;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          const slot = slots.find((s) => s.id === where.id)!;
          return {
            ...slot,
            prompt: data.prompt ?? slot.prompt,
            options: data.options ?? slot.options,
          };
        }),
      },
      lesson: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "lesson-1",
            title: "Intro",
            bodyText: "Value chain lesson body.",
            status: "draft",
          },
        ]),
      },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-gen" }) },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, jwtService))
      .post("/v1/admin/quizzes/weeks/1/generate")
      .set("Authorization", "Bearer tok")
      .send({})
      .expect(200);

    expect(res.body.questions).toHaveLength(5);
    expect(res.body.generation.provider).toBe("deterministic");
    expect(res.body.questions[0].options).toHaveLength(4);
    expect(prisma.auditEvent.create).toHaveBeenCalled();
  });

  it("lists quiz questions for admin (S8-11)", async () => {
    const now = new Date("2026-07-12T12:00:00.000Z");
    const prisma = {
      quiz: {
        findMany: vi.fn().mockResolvedValue([{ id: quizId, courseId, weekNumber: 2 }]),
      },
      quizQuestion: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: questionId,
            quizId,
            position: 1,
            prompt: "Pick soil?",
            options: [
              { label: "A", text: "Clay", is_correct: false },
              { label: "B", text: "Loam", is_correct: true },
            ],
            createdAt: now,
            updatedAt: now,
          },
        ]),
      },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, jwtService))
      .get("/v1/admin/quizzes/questions?weekNumber=2")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.questions).toHaveLength(1);
    expect(res.body.questions[0]).toMatchObject({
      weekNumber: 2,
      prompt: "Pick soil?",
    });
    expect(res.body.questions[0].options[1].isCorrect).toBe(true);
  });
});
