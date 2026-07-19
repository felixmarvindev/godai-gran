import { describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { createAdminAssignmentsRouter } from "./admin-assignments.js";
import { errorHandler } from "../middleware/error-handler.js";

function buildApp(prisma: PrismaClient, jwtService: JwtService) {
  const app = express();
  app.use(express.json());
  app.use(
    "/v1/admin/assignments",
    createAdminAssignmentsRouter({
      prisma,
      jwtService,
      nodeEnv: "test",
    })
  );
  app.use(errorHandler);
  return app;
}

describe("GET /v1/admin/assignments (S6-10)", () => {
  it("lists submitted assignments filtered by week", async () => {
    const submittedAt = new Date("2026-07-12T10:00:00.000Z");
    const prisma = {
      assignment: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "a1",
            userId: "user-1",
            courseId: "course-1",
            weekNumber: 3,
            submitted: true,
            submittedAt,
            createdAt: submittedAt,
            updatedAt: submittedAt,
          },
        ]),
      },
      user: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ id: "user-1", msisdn: "+254711000001", fullName: "Jane Farmer" }]),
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
      .get("/v1/admin/assignments?weekNumber=3")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.assignments).toHaveLength(1);
    expect(res.body.assignments[0]).toMatchObject({
      weekNumber: 3,
      fullName: "Jane Farmer",
      msisdn: "+254711000001",
    });
    expect(prisma.assignment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ submitted: true, weekNumber: 3 }),
      })
    );
  });

  it("requires auth", async () => {
    const prisma = {} as unknown as PrismaClient;
    const jwtService = { verifyToken: vi.fn() } as unknown as JwtService;
    await request(buildApp(prisma, jwtService)).get("/v1/admin/assignments").expect(401);
  });
});
