import { describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { createCertificatesRouter } from "./certificates.js";
import { errorHandler } from "../middleware/error-handler.js";

const now = new Date("2026-07-12T18:00:00.000Z");

function buildApp(
  prisma: PrismaClient,
  jwtService: JwtService,
  options?: {
    smsAdapter?: import("@godai/channels").SmsAdapter | null;
    allowlist?: string[];
  }
) {
  const app = express();
  app.use(express.json());
  app.use(
    "/v1/certificates",
    createCertificatesRouter({
      prisma,
      jwtService,
      smsAdapter: options?.smsAdapter ?? null,
      allowlistPolicy: { nodeEnv: "test", allowlist: options?.allowlist ?? [] },
    })
  );
  app.use(errorHandler);
  return app;
}

describe("GET /v1/certificates/verify/:code (S6-06)", () => {
  it("returns holder name, course, issuedAt for valid code", async () => {
    const prisma = {
      certificate: {
        findUnique: vi.fn().mockResolvedValue({
          id: "cert-1",
          userId: "user-1",
          courseId: "course-1",
          pdfUrl: "file:///tmp/c.pdf",
          certificateCode: "GRAN-AVO-ABC12345",
          issuedAt: now,
          createdAt: now,
        }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue({ fullName: "Jane Farmer" }),
      },
      course: {
        findUnique: vi.fn().mockResolvedValue({ title: "Commercial Avocado Farming" }),
      },
    } as unknown as PrismaClient;

    const jwtService = { verifyToken: vi.fn() } as unknown as JwtService;
    const app = buildApp(prisma, jwtService);

    const res = await request(app).get("/v1/certificates/verify/GRAN-AVO-ABC12345").expect(200);

    expect(res.body).toMatchObject({
      valid: true,
      holderName: "Jane Farmer",
      courseTitle: "Commercial Avocado Farming",
      certificateCode: "GRAN-AVO-ABC12345",
    });
    expect(res.body.issuedAt).toBe(now.toISOString());
    expect(res.body.disclaimer).toContain("platform-issued");
  });

  it("returns 404 for unknown code", async () => {
    const prisma = {
      certificate: { findUnique: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaClient;
    const jwtService = { verifyToken: vi.fn() } as unknown as JwtService;
    const app = buildApp(prisma, jwtService);

    await request(app).get("/v1/certificates/verify/UNKNOWN").expect(404);
  });
});

describe("GET /v1/certificates (S6-07)", () => {
  it("requires auth", async () => {
    const prisma = {} as unknown as PrismaClient;
    const jwtService = { verifyToken: vi.fn() } as unknown as JwtService;
    const app = buildApp(prisma, jwtService);
    await request(app).get("/v1/certificates").expect(401);
  });

  it("lists certificates for JWT subject", async () => {
    const prisma = {
      certificate: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "cert-1",
            userId: "user-1",
            courseId: "course-1",
            pdfUrl: "file:///tmp/c.pdf",
            certificateCode: "GRAN-AVO-ABC12345",
            issuedAt: now,
            createdAt: now,
          },
        ]),
      },
    } as unknown as PrismaClient;
    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({ sub: "user-1", purpose: "access" }),
    } as unknown as JwtService;
    const app = buildApp(prisma, jwtService);

    const res = await request(app)
      .get("/v1/certificates")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.certificates).toHaveLength(1);
    expect(res.body.certificates[0].certificateCode).toBe("GRAN-AVO-ABC12345");
  });
});

describe("POST /v1/certificates/generate (S6-07)", () => {
  it("returns 422 when not eligible", async () => {
    const outboxRow = {
      id: "outbox-1",
      msisdn: "+254711000001",
      channel: "sms",
      body: "remedial",
      templateId: "gran_certificate_remedial_v1",
      status: "pending",
      attempts: 0,
      idempotencyKey: "cert-remedial:user-1:course-1:sms",
    };
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "user-1",
          msisdn: "+254711000001",
          fullName: "Jane Farmer",
          whatsappOptedIn: false,
        }),
      },
      course: {
        findUnique: vi.fn().mockResolvedValue({
          id: "course-1",
          title: "Commercial Avocado Farming",
        }),
      },
      enrolment: {
        findFirst: vi.fn().mockResolvedValue({ courseId: "course-1" }),
      },
      lessonLog: { count: vi.fn().mockResolvedValue(0) },
      quizAttempt: { findMany: vi.fn().mockResolvedValue([]) },
      assignment: { count: vi.fn().mockResolvedValue(0) },
      certificate: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn() },
      notificationOutbox: {
        create: vi.fn().mockResolvedValue(outboxRow),
        findUnique: vi.fn().mockResolvedValue(outboxRow),
        update: vi.fn().mockResolvedValue({ ...outboxRow, status: "sent" }),
      },
    } as unknown as PrismaClient;

    const jwtService = {
      verifyToken: vi.fn().mockResolvedValue({ sub: "user-1", purpose: "access" }),
    } as unknown as JwtService;
    const smsAdapter = {
      send: vi.fn().mockResolvedValue({ providerMessageId: "m1", status: "sent" }),
    } as unknown as import("@godai/channels").SmsAdapter;
    const app = buildApp(prisma, jwtService, {
      smsAdapter,
      allowlist: ["+254711000001"],
    });

    const res = await request(app)
      .post("/v1/certificates/generate")
      .set("Authorization", "Bearer tok")
      .send({})
      .expect(422);

    expect(res.body.status).toBe("not_eligible");
    expect(res.body.eligibility.eligible).toBe(false);
  });
});
