import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { NotFoundError } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import { requireAdminDispatchKey, requireAdminRole } from "../middleware/admin-access.js";

/**
 * Admin user consent ledger (S8-05).
 * GET /v1/admin/users/:userId/consents
 */
export function createAdminUsersRouter(deps: {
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

  router.get("/:userId/consents", ...admin, async (req, res, next) => {
    try {
      const userId = req.params.userId;
      const user = await deps.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });
      if (!user) {
        throw new NotFoundError("User not found");
      }

      const consents = await deps.prisma.consentLog.findMany({
        where: { userId },
        orderBy: { grantedAt: "asc" },
        select: {
          id: true,
          consentType: true,
          policyVersion: true,
          channel: true,
          grantedAt: true,
        },
      });

      res.json({
        userId,
        consents: consents.map((c) => ({
          id: c.id,
          consentType: c.consentType,
          policyVersion: c.policyVersion,
          channel: c.channel,
          grantedAt: c.grantedAt.toISOString(),
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
