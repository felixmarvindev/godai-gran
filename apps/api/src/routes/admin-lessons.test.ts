import { describe, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { createAdminLessonsRouter } from "./admin-lessons.js";

describe("createAdminLessonsRouter production gate", () => {
  it("requires x-lesson-dispatch-key in production", async () => {
    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({
        sub: "user-1",
        purpose: "access",
        msisdn: "+254700000001",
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
