/**
 * Admin-only agent ↔ learner cohort management (S10-04).
 * GET/POST /v1/admin/agent-learners
 * DELETE /v1/admin/agent-learners/:id
 */

import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import { NotFoundError, ValidationError, type JwtService } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import { requireAdminDispatchKey, requireAdminRole } from "../middleware/admin-access.js";

const listQuerySchema = z.object({
  agentId: z.string().min(1).optional(),
  active: z.enum(["true", "false", "all"]).optional().default("true"),
});

const assignBodySchema = z.object({
  agentId: z.string().min(1),
  learnerId: z.string().min(1),
});

export function createAdminAgentLearnersRouter(deps: {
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
      const query = listQuerySchema.parse(req.query);
      const rows = await deps.prisma.agentLearner.findMany({
        where: {
          ...(query.agentId ? { agentId: query.agentId } : {}),
          ...(query.active === "all" ? {} : { active: query.active === "true" }),
        },
        orderBy: { assignedAt: "desc" },
        take: 500,
        include: {
          agent: { select: { id: true, fullName: true, msisdn: true, userType: true } },
          learner: { select: { id: true, fullName: true, msisdn: true, userType: true } },
        },
      });

      res.json({
        assignments: rows.map((r) => ({
          id: r.id,
          agentId: r.agentId,
          learnerId: r.learnerId,
          assignedAt: r.assignedAt.toISOString(),
          assignedBy: r.assignedBy,
          active: r.active,
          agent: r.agent,
          learner: r.learner,
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/", ...admin, async (req, res, next) => {
    try {
      const body = assignBodySchema.parse(req.body);
      const [agent, learner] = await Promise.all([
        deps.prisma.user.findUnique({
          where: { id: body.agentId },
          select: { id: true, userType: true },
        }),
        deps.prisma.user.findUnique({
          where: { id: body.learnerId },
          select: { id: true, userType: true },
        }),
      ]);
      if (!agent || agent.userType !== "field_agent") {
        throw new ValidationError("agentId must be a field_agent user");
      }
      if (!learner || learner.userType === "admin" || learner.userType === "field_agent") {
        throw new ValidationError("learnerId must be a learner user");
      }

      const assignedBy = typeof req.auth?.sub === "string" ? req.auth.sub : null;
      const row = await deps.prisma.agentLearner.upsert({
        where: {
          agentId_learnerId: { agentId: body.agentId, learnerId: body.learnerId },
        },
        create: {
          agentId: body.agentId,
          learnerId: body.learnerId,
          assignedBy,
          active: true,
        },
        update: {
          active: true,
          assignedBy,
          assignedAt: new Date(),
        },
      });

      res.status(201).json({
        assignment: {
          id: row.id,
          agentId: row.agentId,
          learnerId: row.learnerId,
          assignedAt: row.assignedAt.toISOString(),
          assignedBy: row.assignedBy,
          active: row.active,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/:id", ...admin, async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const existing = await deps.prisma.agentLearner.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError("Assignment not found");
      }
      const updated = await deps.prisma.agentLearner.update({
        where: { id },
        data: { active: false },
      });
      res.json({
        assignment: {
          id: updated.id,
          agentId: updated.agentId,
          learnerId: updated.learnerId,
          active: updated.active,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
