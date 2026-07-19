import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import { AssignmentRepository } from "@godai/gran";
import type { JwtService } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import { requireAdminDispatchKey, requireAdminRole } from "../middleware/admin-access.js";

const querySchema = z.object({
  courseId: z.string().uuid().optional(),
  weekNumber: z.coerce.number().int().min(1).max(10).optional(),
  take: z.coerce.number().int().min(1).max(500).optional(),
});

/**
 * GET /v1/admin/assignments — submitted DONE list (S6-10).
 */
export function createAdminAssignmentsRouter(deps: {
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
  const assignments = new AssignmentRepository(deps.prisma);

  router.get("/", ...admin, async (req, res, next) => {
    try {
      const query = querySchema.parse(req.query);
      const rows = await assignments.listSubmitted({
        courseId: query.courseId,
        weekNumber: query.weekNumber,
        take: query.take,
      });

      const userIds = [...new Set(rows.map((r) => r.userId))];
      const users = await deps.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, msisdn: true, fullName: true },
      });
      const userById = new Map(users.map((u) => [u.id, u]));

      res.json({
        assignments: rows.map((a) => {
          const user = userById.get(a.userId);
          return {
            id: a.id,
            userId: a.userId,
            msisdn: user?.msisdn ?? null,
            fullName: user?.fullName ?? null,
            courseId: a.courseId,
            weekNumber: a.weekNumber,
            submittedAt: a.submittedAt?.toISOString() ?? null,
          };
        }),
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
