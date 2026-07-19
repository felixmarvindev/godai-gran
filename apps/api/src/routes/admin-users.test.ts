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

describe("GET /v1/admin/users (S8-09)", () => {
  const adminJwt = {
    verifyToken: vi.fn().mockResolvedValue({
      sub: "admin-1",
      purpose: "access",
      msisdn: "+254700000099",
      role: "admin",
    }),
  } as unknown as JwtService;

  it("lists paginated learners with filters", async () => {
    const createdAt = new Date("2026-07-10T12:00:00.000Z");
    const prisma = {
      user: {
        count: vi.fn().mockResolvedValue(1),
        findMany: vi.fn().mockResolvedValue([
          {
            id: "user-1",
            msisdn: "+254711000001",
            fullName: "Jane Farmer",
            userType: "smallholder",
            status: "active",
            whatsappOptedIn: true,
            registrationChannel: "ussd",
            countyId: 1,
            createdAt,
            county: { id: 1, name: "Murang'a" },
            enrolments: [
              {
                id: "enr-1",
                status: "active",
                courseId: "course-1",
                currentWeek: 2,
                currentLesson: 3,
                course: { title: "Commercial Avocado Farming" },
              },
            ],
          },
        ]),
      },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, adminJwt))
      .get("/v1/admin/users?countyId=1&status=active&enrolmentStatus=active&page=1&pageSize=25")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.total).toBe(1);
    expect(res.body.users[0]).toMatchObject({
      id: "user-1",
      fullName: "Jane Farmer",
      countyName: "Murang'a",
      activeEnrolment: {
        courseTitle: "Commercial Avocado Farming",
        currentWeek: 2,
      },
    });
    expect(prisma.user.findMany).toHaveBeenCalled();
  });

  it("returns learner detail with progress and consents", async () => {
    const createdAt = new Date("2026-07-10T12:00:00.000Z");
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "user-1",
          msisdn: "+254711000001",
          fullName: "Jane Farmer",
          userType: "smallholder",
          status: "active",
          whatsappOptedIn: true,
          isVerified: true,
          registrationChannel: "ussd",
          countyId: 1,
          subcountyId: null,
          wardId: null,
          createdAt,
          county: { id: 1, name: "Murang'a" },
          subcounty: null,
          ward: null,
          enrolments: [
            {
              id: "enr-1",
              status: "active",
              courseId: "course-1",
              currentWeek: 2,
              currentLesson: 3,
              createdAt,
              updatedAt: createdAt,
              course: { id: "course-1", title: "Commercial Avocado Farming", slug: "avocado" },
            },
          ],
          consentLogs: [
            {
              id: "c1",
              consentType: "registration",
              policyVersion: "2026-07-01",
              channel: "ussd",
              grantedAt: createdAt,
            },
          ],
        }),
      },
      lessonLog: { count: vi.fn().mockResolvedValueOnce(10).mockResolvedValueOnce(8) },
      quizAttempt: { count: vi.fn().mockResolvedValue(2) },
      certificate: { findMany: vi.fn().mockResolvedValue([]) },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, adminJwt))
      .get("/v1/admin/users/user-1")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.user.fullName).toBe("Jane Farmer");
    expect(res.body.progress).toEqual({
      lessonsDelivered: 10,
      lessonsConfirmed: 8,
      quizAttempts: 2,
    });
    expect(res.body.consents).toHaveLength(1);
    expect(res.body.enrolments[0].courseSlug).toBe("avocado");
  });
});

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

describe("PATCH /v1/admin/users/:userId/notes (S9-04)", () => {
  const adminJwt = {
    verifyToken: vi.fn().mockResolvedValue({
      sub: "admin-1",
      purpose: "access",
      msisdn: "+254700000099",
      role: "admin",
    }),
  } as unknown as JwtService;

  it("updates agent notes", async () => {
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({ id: "user-1" }),
        update: vi.fn().mockResolvedValue({
          id: "user-1",
          adminNotes: "Day 21 visit — farmer resumed",
        }),
      },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, adminJwt))
      .patch("/v1/admin/users/user-1/notes")
      .set("Authorization", "Bearer tok")
      .send({ adminNotes: "Day 21 visit — farmer resumed" })
      .expect(200);

    expect(res.body).toEqual({
      userId: "user-1",
      adminNotes: "Day 21 visit — farmer resumed",
    });
    expect(prisma.user.update).toHaveBeenCalled();
  });
});
