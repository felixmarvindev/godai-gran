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
    expect(res.body.blocked[0].stubMessage).toContain("Week 2");
  });

  it("queues stub notify for blocked learner", async () => {
    const outbox = {
      id: "outbox-1",
      idempotencyKey: `quiz-blocked:${userId}:${courseId}:2`,
    };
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
        }),
      },
      notificationOutbox: {
        create: vi.fn().mockResolvedValue(outbox),
      },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, jwtService))
      .post("/v1/admin/quizzes/blocked/notify")
      .set("Authorization", "Bearer tok")
      .send({ userId, weekNumber: 2 })
      .expect(200);

    expect(res.body.notified).toBe(1);
    expect(res.body.results[0].channel).toBe("stub");
    expect(res.body.results[0].outboxId).toBe("outbox-1");
  });

  it("patches quiz question options", async () => {
    const now = new Date("2026-07-12T12:00:00.000Z");
    const prisma = {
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
  });
});
