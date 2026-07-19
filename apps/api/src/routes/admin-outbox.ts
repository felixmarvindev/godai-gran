import { Router } from "express";
import { z } from "zod";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { SmsAdapter, WhatsAppSender } from "@godai/channels";
import type { JwtService } from "@godai/platform-kernel";
import { NotFoundError, ValidationError } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import { requireAdminDispatchKey, requireAdminRole } from "../middleware/admin-access.js";
import type { SmsAllowlistPolicy } from "../notifications/sms-allowlist.js";
import { enqueueNotification } from "../notifications/notification-outbox.js";
import { sendPendingSms } from "../notifications/sms-outbox.js";
import { sendPendingWhatsApp } from "../notifications/whatsapp-outbox.js";

const listOutboxSchema = z.object({
  status: z.enum(["pending", "sent", "failed"]).optional(),
  channel: z.enum(["sms", "whatsapp", "ussd"]).optional(),
  msisdn: z.string().trim().min(3).max(20).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(25),
});

const listDlqSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(25),
});

export function dlqRetryIdempotencyKey(dlqId: string): string {
  return `dlq-retry:${dlqId}`;
}

/**
 * Admin outbox + DLQ triage (S8-10).
 * GET  /v1/admin/outbox
 * GET  /v1/admin/outbox/dlq
 * POST /v1/admin/outbox/dlq/:dlqId/retry
 */
export function createAdminOutboxRouter(deps: {
  prisma: PrismaClient;
  jwtService: JwtService;
  nodeEnv: string;
  dispatchKey?: string;
  smsAdapter?: SmsAdapter | null;
  allowlistPolicy?: SmsAllowlistPolicy;
  whatsappSender?: WhatsAppSender | null;
}): Router {
  const router = Router();
  const auth = createAuthMiddleware(deps.jwtService);
  const gate = requireAdminDispatchKey({
    nodeEnv: deps.nodeEnv,
    dispatchKey: deps.dispatchKey,
  });
  const admin = [auth, requireAccessToken, requireAdminRole, gate] as const;
  const allowlistPolicy = deps.allowlistPolicy ?? {
    nodeEnv: deps.nodeEnv,
    allowlist: [],
  };

  router.get("/", ...admin, async (req, res, next) => {
    try {
      const query = listOutboxSchema.parse(req.query);
      const where: Prisma.NotificationOutboxWhereInput = {};
      if (query.status) where.status = query.status;
      if (query.channel) where.channel = query.channel;
      if (query.msisdn) where.msisdn = { contains: query.msisdn };

      const skip = (query.page - 1) * query.pageSize;
      const [total, rows, grouped] = await Promise.all([
        deps.prisma.notificationOutbox.count({ where }),
        deps.prisma.notificationOutbox.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take: query.pageSize,
          select: {
            id: true,
            msisdn: true,
            channel: true,
            templateId: true,
            status: true,
            attempts: true,
            idempotencyKey: true,
            correlationId: true,
            createdAt: true,
            body: true,
          },
        }),
        deps.prisma.notificationOutbox.groupBy({
          by: ["status"],
          _count: { _all: true },
        }),
      ]);

      const counts = { pending: 0, sent: 0, failed: 0 };
      for (const g of grouped) {
        if (g.status === "pending" || g.status === "sent" || g.status === "failed") {
          counts[g.status] = g._count._all;
        }
      }

      res.json({
        page: query.page,
        pageSize: query.pageSize,
        total,
        counts,
        items: rows.map((r) => ({
          id: r.id,
          msisdn: r.msisdn,
          channel: r.channel,
          templateId: r.templateId,
          status: r.status,
          attempts: r.attempts,
          idempotencyKey: r.idempotencyKey,
          correlationId: r.correlationId,
          createdAt: r.createdAt.toISOString(),
          bodyPreview: r.body.slice(0, 120),
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/dlq", ...admin, async (req, res, next) => {
    try {
      const query = listDlqSchema.parse(req.query);
      const skip = (query.page - 1) * query.pageSize;
      const [total, rows] = await Promise.all([
        deps.prisma.notificationDlq.count(),
        deps.prisma.notificationDlq.findMany({
          orderBy: { failedAt: "desc" },
          skip,
          take: query.pageSize,
          select: {
            id: true,
            outboxId: true,
            error: true,
            failedAt: true,
            outbox: {
              select: {
                msisdn: true,
                channel: true,
                templateId: true,
                status: true,
                attempts: true,
                body: true,
                idempotencyKey: true,
              },
            },
          },
        }),
      ]);

      res.json({
        page: query.page,
        pageSize: query.pageSize,
        total,
        items: rows.map((r) => ({
          id: r.id,
          outboxId: r.outboxId,
          error: r.error,
          failedAt: r.failedAt.toISOString(),
          outbox: {
            msisdn: r.outbox.msisdn,
            channel: r.outbox.channel,
            templateId: r.outbox.templateId,
            status: r.outbox.status,
            attempts: r.outbox.attempts,
            idempotencyKey: r.outbox.idempotencyKey,
            bodyPreview: r.outbox.body.slice(0, 120),
          },
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/dlq/:dlqId/retry", ...admin, async (req, res, next) => {
    try {
      const dlqId = String(req.params.dlqId);
      const dlq = await deps.prisma.notificationDlq.findUnique({
        where: { id: dlqId },
        include: { outbox: true },
      });
      if (!dlq) {
        throw new NotFoundError("DLQ entry not found");
      }
      if (dlq.outbox.channel === "ussd") {
        throw new ValidationError("USSD outbox rows cannot be retried as push notifications");
      }

      const retryKey = dlqRetryIdempotencyKey(dlqId);
      const enqueued = await enqueueNotification(deps.prisma, {
        msisdn: dlq.outbox.msisdn,
        channel: dlq.outbox.channel,
        body: dlq.outbox.body,
        templateId: dlq.outbox.templateId ?? "gran_dlq_retry_v1",
        idempotencyKey: retryKey,
        correlationId: dlq.outbox.correlationId ?? dlqId,
      });

      if (enqueued.isNew) {
        if (dlq.outbox.channel === "sms") {
          await sendPendingSms(deps.prisma, enqueued.outboxId, deps.smsAdapter ?? null, {
            allowlistPolicy,
          });
        } else {
          await sendPendingWhatsApp(deps.prisma, enqueued.outboxId, {
            sender: deps.whatsappSender ?? null,
          });
        }
      }

      const retryOutbox = await deps.prisma.notificationOutbox.findUnique({
        where: { id: enqueued.outboxId },
        select: { id: true, status: true, attempts: true },
      });

      res.json({
        status: enqueued.isNew ? "retried" : "already_retried",
        dlqId,
        outboxId: enqueued.outboxId,
        retryStatus: retryOutbox?.status ?? null,
        attempts: retryOutbox?.attempts ?? null,
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
