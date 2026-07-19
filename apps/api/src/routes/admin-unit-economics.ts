import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import { requireAdminDispatchKey, requireAdminRole } from "../middleware/admin-access.js";
import {
  computeUnitEconomics,
  isSmsFallbackKey,
  parseChannelCostRates,
  type ChannelCostRatesKes,
} from "../admin/unit-economics.js";

const querySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

function round4(n: number | null): number | null {
  if (n == null) return null;
  return Math.round(n * 10000) / 10000;
}

/**
 * Admin unit economics (S9-06 / EA-021).
 * GET /v1/admin/unit-economics
 */
export function createAdminUnitEconomicsRouter(deps: {
  prisma: PrismaClient;
  jwtService: JwtService;
  nodeEnv: string;
  dispatchKey?: string;
  rates?: ChannelCostRatesKes;
}): Router {
  const router = Router();
  const auth = createAuthMiddleware(deps.jwtService);
  const gate = requireAdminDispatchKey({
    nodeEnv: deps.nodeEnv,
    dispatchKey: deps.dispatchKey,
  });
  const admin = [auth, requireAccessToken, requireAdminRole, gate] as const;
  const rates = deps.rates ?? parseChannelCostRates(process.env);

  router.get("/", ...admin, async (req, res, next) => {
    try {
      const query = querySchema.parse(req.query);
      const from = query.from ? new Date(query.from) : undefined;
      const to = query.to ? new Date(query.to) : undefined;
      const createdAt =
        from || to
          ? {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            }
          : undefined;

      const outboxWhere = {
        status: "sent" as const,
        ...(createdAt ? { createdAt } : {}),
      };

      const [
        channelGroups,
        fallbackRows,
        reminderLesson,
        reminderQuiz,
        reminderReengage,
        ussdSessions,
        activeLearners,
        certifiedFarmers,
      ] = await Promise.all([
        deps.prisma.notificationOutbox.groupBy({
          by: ["channel"],
          where: outboxWhere,
          _count: { _all: true },
        }),
        deps.prisma.notificationOutbox.findMany({
          where: {
            ...outboxWhere,
            channel: "sms",
            idempotencyKey: { contains: "sms-fallback" },
          },
          select: { idempotencyKey: true },
        }),
        deps.prisma.notificationOutbox.count({
          where: {
            ...outboxWhere,
            OR: [
              { templateId: "gran_lesson_reminder_v1" },
              { idempotencyKey: { startsWith: "reminder:" } },
            ],
          },
        }),
        deps.prisma.notificationOutbox.count({
          where: {
            ...outboxWhere,
            OR: [
              { templateId: "gran_quiz_reminder_v1" },
              { idempotencyKey: { startsWith: "quiz-reminder:" } },
            ],
          },
        }),
        deps.prisma.notificationOutbox.count({
          where: {
            ...outboxWhere,
            OR: [
              { templateId: "gran_reengagement_v1" },
              { idempotencyKey: { startsWith: "reengagement:" } },
            ],
          },
        }),
        deps.prisma.auditEvent.count({
          where: {
            action: "ussd.session_started",
            ...(createdAt ? { createdAt } : {}),
          },
        }),
        deps.prisma.enrolment.count({ where: { status: "active" } }),
        deps.prisma.certificate.count(),
      ]);

      const messagesByChannel = { whatsapp: 0, sms: 0, ussd: 0 };
      for (const g of channelGroups) {
        if (g.channel === "whatsapp" || g.channel === "sms" || g.channel === "ussd") {
          messagesByChannel[g.channel] = g._count._all;
        }
      }

      const smsFallbackCount = fallbackRows.filter((r) =>
        isSmsFallbackKey(r.idempotencyKey)
      ).length;
      const smsPrimaryCount = Math.max(0, messagesByChannel.sms - smsFallbackCount);

      const counts = {
        messagesByChannel,
        smsFallbackCount,
        smsPrimaryCount,
        reminderLessonCount: reminderLesson,
        reminderQuizCount: reminderQuiz,
        reminderReengagementCount: reminderReengage,
        ussdSessions,
        activeLearners,
        certifiedFarmers,
      };
      const computed = computeUnitEconomics(counts, rates);

      res.json({
        window: {
          from: from?.toISOString() ?? null,
          to: to?.toISOString() ?? null,
        },
        ratesKes: rates,
        counts,
        metrics: {
          messagesTotal: computed.messagesTotal,
          messagesPerActiveLearner: round4(computed.messagesPerActiveLearner),
          smsFallbackShare: round4(computed.smsFallbackShare),
          reminderVolume: computed.reminderVolume,
          estimatedCostKes: round4(computed.estimatedCostKes),
          costPerActiveLearnerKes: round4(computed.costPerActiveLearnerKes),
          costPerCertifiedFarmerKes: round4(computed.costPerCertifiedFarmerKes),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
