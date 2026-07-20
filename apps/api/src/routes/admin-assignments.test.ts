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

const adminJwt = {
  verifyToken: vi.fn().mockResolvedValue({
    sub: "admin-1",
    purpose: "access",
    msisdn: "+254700000099",
    role: "admin",
  }),
} as unknown as JwtService;

describe("GET /v1/admin/assignments (S6-10 / S10-03)", () => {
  it("lists submitted assignments with proof media", async () => {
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
            proofStatus: "pending_review",
            proofReviewedAt: null,
            proofReviewedBy: null,
            proofReviewNote: null,
            createdAt: submittedAt,
            updatedAt: submittedAt,
          },
        ]),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      user: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ id: "user-1", msisdn: "+254711000001", fullName: "Jane Farmer" }]),
      },
      mediaAsset: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "m1",
            assignmentId: "a1",
            kind: "image",
            mimeType: "image/jpeg",
            url: "file:///tmp/proof.jpg",
            byteSize: 1200,
            createdAt: submittedAt,
          },
        ]),
        update: vi.fn(),
      },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, adminJwt))
      .get("/v1/admin/assignments?weekNumber=3&proofStatus=pending_review")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.assignments).toHaveLength(1);
    expect(res.body.assignments[0]).toMatchObject({
      weekNumber: 3,
      fullName: "Jane Farmer",
      proofStatus: "pending_review",
      proofMedia: [{ id: "m1", kind: "image" }],
    });
    expect(prisma.assignment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          submitted: true,
          weekNumber: 3,
          proofStatus: "pending_review",
        }),
      })
    );
  });

  it("requires auth", async () => {
    const prisma = {} as unknown as PrismaClient;
    const jwtService = { verifyToken: vi.fn() } as unknown as JwtService;
    await request(buildApp(prisma, jwtService)).get("/v1/admin/assignments").expect(401);
  });
});

describe("PATCH /v1/admin/assignments/:id/proof (S10-03)", () => {
  it("approves pending proof", async () => {
    const submittedAt = new Date("2026-07-12T10:00:00.000Z");
    const row = {
      id: "a1",
      userId: "user-1",
      courseId: "course-1",
      weekNumber: 1,
      submitted: true,
      submittedAt,
      proofStatus: "pending_review",
      proofReviewedAt: null,
      proofReviewedBy: null,
      proofReviewNote: null,
      createdAt: submittedAt,
      updatedAt: submittedAt,
    };
    const prisma = {
      assignment: {
        findUnique: vi.fn().mockResolvedValue(row),
        update: vi.fn().mockResolvedValue({
          ...row,
          proofStatus: "approved",
          proofReviewedAt: submittedAt,
          proofReviewedBy: "admin-1",
        }),
        findMany: vi.fn(),
      },
      user: { findMany: vi.fn() },
      mediaAsset: { findMany: vi.fn(), update: vi.fn() },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, adminJwt))
      .patch("/v1/admin/assignments/a1/proof")
      .set("Authorization", "Bearer tok")
      .send({ action: "approve" })
      .expect(200);

    expect(res.body.assignment).toMatchObject({
      id: "a1",
      proofStatus: "approved",
      proofReviewedBy: "admin-1",
    });
  });
});
