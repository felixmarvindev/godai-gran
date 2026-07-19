import { describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { createAdminOutboxRouter, dlqRetryIdempotencyKey } from "./admin-outbox.js";
import { errorHandler } from "../middleware/error-handler.js";

function buildApp(
  prisma: PrismaClient,
  jwtService: JwtService,
  extras?: { smsAdapter?: { send: ReturnType<typeof vi.fn> } }
) {
  const app = express();
  app.use(express.json());
  app.use(
    "/v1/admin/outbox",
    createAdminOutboxRouter({
      prisma,
      jwtService,
      nodeEnv: "test",
      smsAdapter: (extras?.smsAdapter as never) ?? null,
      allowlistPolicy: { nodeEnv: "test", allowlist: ["+254711000001"] },
      whatsappSender: null,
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

describe("admin outbox + DLQ (S8-10)", () => {
  it("lists outbox with status counts", async () => {
    const createdAt = new Date("2026-07-19T12:00:00.000Z");
    const prisma = {
      notificationOutbox: {
        count: vi.fn().mockResolvedValue(1),
        findMany: vi.fn().mockResolvedValue([
          {
            id: "ob-1",
            msisdn: "+254711000001",
            channel: "sms",
            templateId: "gran_otp_v1",
            status: "failed",
            attempts: 2,
            idempotencyKey: "otp:1",
            correlationId: null,
            createdAt,
            body: "Your OTP is 1234",
          },
        ]),
        groupBy: vi.fn().mockResolvedValue([
          { status: "pending", _count: { _all: 3 } },
          { status: "sent", _count: { _all: 10 } },
          { status: "failed", _count: { _all: 2 } },
        ]),
      },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, adminJwt))
      .get("/v1/admin/outbox?status=failed")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.counts).toEqual({ pending: 3, sent: 10, failed: 2 });
    expect(res.body.items[0]).toMatchObject({
      id: "ob-1",
      status: "failed",
      bodyPreview: "Your OTP is 1234",
    });
  });

  it("lists DLQ entries with outbox context", async () => {
    const failedAt = new Date("2026-07-19T13:00:00.000Z");
    const prisma = {
      notificationDlq: {
        count: vi.fn().mockResolvedValue(1),
        findMany: vi.fn().mockResolvedValue([
          {
            id: "dlq-1",
            outboxId: "ob-1",
            error: "provider 500",
            failedAt,
            outbox: {
              msisdn: "+254711000001",
              channel: "sms",
              templateId: "gran_otp_v1",
              status: "failed",
              attempts: 3,
              body: "OTP body",
              idempotencyKey: "otp:1",
            },
          },
        ]),
      },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, adminJwt))
      .get("/v1/admin/outbox/dlq")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.total).toBe(1);
    expect(res.body.items[0]).toMatchObject({
      id: "dlq-1",
      error: "provider 500",
      outbox: { channel: "sms", msisdn: "+254711000001" },
    });
  });

  it("retries DLQ by enqueueing idempotent outbox + flush", async () => {
    const outboxRows: Array<Record<string, unknown>> = [];
    const original = {
      id: "ob-1",
      msisdn: "+254711000001",
      channel: "sms" as const,
      body: "Hi Jane, retry me",
      templateId: "gran_lesson_delivery_v1",
      status: "failed",
      correlationId: "corr-1",
      idempotencyKey: "lesson:1",
    };
    const prisma = {
      notificationDlq: {
        findUnique: vi.fn().mockResolvedValue({
          id: "dlq-1",
          outboxId: "ob-1",
          error: "boom",
          outbox: original,
        }),
        create: vi.fn(),
      },
      notificationOutbox: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          const row = {
            id: `ob-retry-${outboxRows.length + 1}`,
            status: "pending",
            attempts: 0,
            ...data,
          };
          outboxRows.push(row);
          return row;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          if (where.id) return outboxRows.find((r) => r.id === where.id) ?? null;
          if (where.idempotencyKey) {
            return outboxRows.find((r) => r.idempotencyKey === where.idempotencyKey) ?? null;
          }
          return null;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          const row = outboxRows.find((r) => r.id === where.id);
          if (!row) return null;
          if (data.status) row.status = data.status;
          if (data.attempts?.increment) {
            row.attempts = Number(row.attempts ?? 0) + data.attempts.increment;
          }
          return row;
        }),
      },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "a1" }) },
    } as unknown as PrismaClient;

    const smsAdapter = {
      send: vi.fn().mockResolvedValue({ providerMessageId: "m-retry" }),
    };

    const res = await request(buildApp(prisma, adminJwt, { smsAdapter }))
      .post("/v1/admin/outbox/dlq/dlq-1/retry")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body.status).toBe("retried");
    expect(res.body.outboxId).toBe("ob-retry-1");
    expect(dlqRetryIdempotencyKey("dlq-1")).toBe("dlq-retry:dlq-1");
    expect(smsAdapter.send).toHaveBeenCalledOnce();
    expect(outboxRows[0]?.idempotencyKey).toBe("dlq-retry:dlq-1");
  });

  it("returns already_retried when retry key exists", async () => {
    const existing = {
      id: "ob-retry-existing",
      status: "sent",
      attempts: 1,
      idempotencyKey: "dlq-retry:dlq-1",
    };
    const prisma = {
      notificationDlq: {
        findUnique: vi.fn().mockResolvedValue({
          id: "dlq-1",
          outboxId: "ob-1",
          error: "boom",
          outbox: {
            id: "ob-1",
            msisdn: "+254711000001",
            channel: "sms",
            body: "body",
            templateId: "t1",
            correlationId: null,
          },
        }),
      },
      notificationOutbox: {
        create: vi.fn().mockRejectedValue({ code: "P2002" }),
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          if (where.idempotencyKey === "dlq-retry:dlq-1") return existing;
          if (where.id === existing.id) return existing;
          return null;
        }),
      },
    } as unknown as PrismaClient;

    const res = await request(buildApp(prisma, adminJwt))
      .post("/v1/admin/outbox/dlq/dlq-1/retry")
      .set("Authorization", "Bearer tok")
      .expect(200);

    expect(res.body).toMatchObject({
      status: "already_retried",
      outboxId: "ob-retry-existing",
      retryStatus: "sent",
    });
  });
});
