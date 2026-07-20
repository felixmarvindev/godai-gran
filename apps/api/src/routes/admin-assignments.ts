import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import {
  AssignmentProofService,
  AssignmentRepository,
  EnrolmentRepository,
  LessonLogRepository,
  isAssignmentProofStatus,
} from "@godai/gran";
import type { JwtService } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import { requireAdminDispatchKey, requireAdminRole } from "../middleware/admin-access.js";

const querySchema = z.object({
  courseId: z.string().uuid().optional(),
  weekNumber: z.coerce.number().int().min(1).max(10).optional(),
  proofStatus: z.string().optional(),
  take: z.coerce.number().int().min(1).max(500).optional(),
});

const reviewSchema = z.object({
  action: z.enum(["approve", "flag"]),
  note: z.string().max(2000).optional(),
});

/**
 * Admin assignments + proof review queue (S6-10 / S10-03).
 * GET /v1/admin/assignments
 * PATCH /v1/admin/assignments/:id/proof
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
  const proofService = new AssignmentProofService(
    new EnrolmentRepository(deps.prisma),
    new LessonLogRepository(deps.prisma),
    assignments,
    async ({ mediaAssetId, assignmentId }) => {
      await deps.prisma.mediaAsset.update({
        where: { id: mediaAssetId },
        data: { assignmentId },
      });
    }
  );

  router.get("/", ...admin, async (req, res, next) => {
    try {
      const query = querySchema.parse(req.query);
      let proofFilter: ReturnType<typeof parseProofStatusFilter> = undefined;
      if (query.proofStatus) {
        proofFilter = parseProofStatusFilter(query.proofStatus);
        if (!proofFilter) {
          res.status(400).json({ error: "invalid_proof_status" });
          return;
        }
      }

      const rows = await assignments.listSubmitted({
        courseId: query.courseId,
        weekNumber: query.weekNumber,
        proofStatus: proofFilter,
        take: query.take,
      });

      const userIds = [...new Set(rows.map((r) => r.userId))];
      const assignmentIds = rows.map((r) => r.id);
      const [users, mediaRows] = await Promise.all([
        deps.prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, msisdn: true, fullName: true },
        }),
        deps.prisma.mediaAsset.findMany({
          where: {
            assignmentId: { in: assignmentIds },
            status: "stored",
          },
          select: {
            id: true,
            assignmentId: true,
            kind: true,
            mimeType: true,
            url: true,
            byteSize: true,
            createdAt: true,
          },
          orderBy: { createdAt: "asc" },
        }),
      ]);
      const userById = new Map(users.map((u) => [u.id, u]));
      const mediaByAssignment = new Map<string, typeof mediaRows>();
      for (const m of mediaRows) {
        if (!m.assignmentId) continue;
        const list = mediaByAssignment.get(m.assignmentId) ?? [];
        list.push(m);
        mediaByAssignment.set(m.assignmentId, list);
      }

      res.json({
        assignments: rows.map((a) => {
          const user = userById.get(a.userId);
          const proofMedia = mediaByAssignment.get(a.id) ?? [];
          return {
            id: a.id,
            userId: a.userId,
            msisdn: user?.msisdn ?? null,
            fullName: user?.fullName ?? null,
            courseId: a.courseId,
            weekNumber: a.weekNumber,
            submittedAt: a.submittedAt?.toISOString() ?? null,
            proofStatus: a.proofStatus,
            proofReviewedAt: a.proofReviewedAt?.toISOString() ?? null,
            proofReviewedBy: a.proofReviewedBy,
            proofReviewNote: a.proofReviewNote,
            proofMedia: proofMedia.map((m) => ({
              id: m.id,
              kind: m.kind,
              mimeType: m.mimeType,
              url: m.url,
              byteSize: m.byteSize,
              createdAt: m.createdAt.toISOString(),
            })),
          };
        }),
      });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id/proof", ...admin, async (req, res, next) => {
    try {
      const body = reviewSchema.parse(req.body);
      const assignmentId = z.string().min(1).parse(req.params.id);
      const reviewedBy = typeof req.auth?.sub === "string" ? req.auth.sub : "admin";

      const result = await proofService.reviewProof({
        assignmentId,
        action: body.action,
        reviewedBy,
        note: body.note,
      });

      if (result.status === "not_found") {
        res.status(404).json({ error: "not_found" });
        return;
      }

      res.json({
        assignment: {
          id: result.assignment.id,
          proofStatus: result.assignment.proofStatus,
          proofReviewedAt: result.assignment.proofReviewedAt?.toISOString() ?? null,
          proofReviewedBy: result.assignment.proofReviewedBy,
          proofReviewNote: result.assignment.proofReviewNote,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

function parseProofStatusFilter(raw: string) {
  const parts = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return undefined;
  if (!parts.every(isAssignmentProofStatus)) return null;
  return parts.length === 1 ? parts[0]! : parts;
}
