import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import { requireAdminDispatchKey, requireAdminRole } from "../middleware/admin-access.js";
import {
  aggregateCertificateVerifyHits,
  CERTIFICATE_VERIFIED_ACTION,
} from "../admin/certificate-verify-analytics.js";

const querySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

/**
 * Admin certificate verification analytics (S9-09 / B-13 demand signal).
 * GET /v1/admin/certificate-verifications
 */
export function createAdminCertificateVerificationsRouter(deps: {
  prisma: PrismaClient;
  jwtService: JwtService;
  nodeEnv: string;
  dispatchKey?: string;
}): Router {
  const router = Router();
  const auth = createAuthMiddleware(deps.jwtService);
  const gate = requireAdminDispatchKey({
    nodeEnv: deps.nodeEnv,
    dispatchKey: deps.dispatchKey,
  });
  const admin = [auth, requireAccessToken, requireAdminRole, gate] as const;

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

      const rows = await deps.prisma.auditEvent.findMany({
        where: {
          action: CERTIFICATE_VERIFIED_ACTION,
          ...(createdAt ? { createdAt } : {}),
        },
        orderBy: { createdAt: "asc" },
        take: 10_000,
        select: {
          createdAt: true,
          payloadJson: true,
        },
      });

      const analytics = aggregateCertificateVerifyHits(rows, {
        from: from ?? null,
        to: to ?? null,
      });

      const courseIds = analytics.byCourse.map((c) => c.courseId);
      const courses =
        courseIds.length > 0
          ? await deps.prisma.course.findMany({
              where: { id: { in: courseIds } },
              select: { id: true, title: true },
            })
          : [];
      const titleById = new Map(courses.map((c) => [c.id, c.title]));

      res.json({
        ...analytics,
        byCourse: analytics.byCourse.map((row) => ({
          ...row,
          courseTitle: titleById.get(row.courseId) ?? null,
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
