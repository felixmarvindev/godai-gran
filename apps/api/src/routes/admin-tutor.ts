import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import { requireAdminDispatchKey, requireAdminRole } from "../middleware/admin-access.js";
import { assertLearnerInCohort } from "../middleware/cohort-scope.js";
import { TUTOR_QA_AUDIT_ACTION, type TutorBetaConfig } from "../tutor/gran-tutor-service.js";

const qaQuerySchema = z.object({
  userId: z.string().min(1).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(25),
});

/**
 * GET /v1/admin/tutor/qa — agronomist audit of Tutor Q/A (S10-06).
 */
export function createAdminTutorRouter(deps: {
  prisma: PrismaClient;
  jwtService: JwtService;
  nodeEnv: string;
  dispatchKey?: string;
  tutorConfig: TutorBetaConfig;
}): Router {
  void deps.tutorConfig;
  const router = Router();
  const auth = createAuthMiddleware(deps.jwtService);
  const gate = requireAdminDispatchKey({
    nodeEnv: deps.nodeEnv,
    dispatchKey: deps.dispatchKey,
  });
  const admin = [auth, requireAccessToken, requireAdminRole, gate] as const;

  router.get("/qa", ...admin, async (req, res, next) => {
    try {
      const query = qaQuerySchema.parse(req.query);
      if (query.userId) {
        await assertLearnerInCohort(deps.prisma, req.auth, query.userId);
      }

      const where = {
        action: TUTOR_QA_AUDIT_ACTION,
        ...(query.userId ? { resourceId: query.userId } : {}),
      };
      const skip = (query.page - 1) * query.pageSize;
      const [total, rows] = await Promise.all([
        deps.prisma.auditEvent.count({ where }),
        deps.prisma.auditEvent.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take: query.pageSize,
          select: {
            id: true,
            resourceId: true,
            payloadJson: true,
            createdAt: true,
          },
        }),
      ]);

      res.json({
        page: query.page,
        pageSize: query.pageSize,
        total,
        items: rows.map((row) => {
          const payload =
            row.payloadJson &&
            typeof row.payloadJson === "object" &&
            !Array.isArray(row.payloadJson)
              ? (row.payloadJson as Record<string, unknown>)
              : {};
          return {
            id: row.id,
            userId: row.resourceId,
            question: typeof payload.question === "string" ? payload.question : null,
            answer: typeof payload.answer === "string" ? payload.answer : null,
            grounded: payload.grounded === true,
            reason: typeof payload.reason === "string" ? payload.reason : null,
            lessonIds: Array.isArray(payload.lessonIds)
              ? payload.lessonIds.filter((id): id is string => typeof id === "string")
              : [],
            model: typeof payload.model === "string" ? payload.model : null,
            provider: typeof payload.provider === "string" ? payload.provider : null,
            createdAt: row.createdAt.toISOString(),
          };
        }),
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
