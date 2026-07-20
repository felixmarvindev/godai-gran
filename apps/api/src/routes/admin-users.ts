import { Router } from "express";
import { z } from "zod";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { JwtService, IdentityService } from "@godai/platform-kernel";
import { CONSENT_POLICY_VERSION, NotFoundError } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import {
  requireAdminDispatchKey,
  requireAdminRole,
  requireConsoleRole,
} from "../middleware/admin-access.js";
import { assertLearnerInCohort, resolveCohortLearnerIds } from "../middleware/cohort-scope.js";
import { grantTutorBetaConsent } from "../tutor/grant-tutor-beta-consent.js";
import type { TutorBetaConfig } from "../tutor/gran-tutor-service.js";

const listQuerySchema = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  countyId: z.coerce.number().int().positive().optional(),
  status: z.enum(["active", "paused", "suspended"]).optional(),
  enrolmentStatus: z.enum(["active", "paused", "completed", "failed", "none"]).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(25),
});

const notesBodySchema = z.object({
  adminNotes: z.string().max(4000).nullable(),
});

const msisdnBodySchema = z.object({
  newMsisdn: z.string().min(8),
  reason: z.string().max(500).optional(),
  recoveryLogId: z.string().min(1).optional(),
  method: z.enum(["field_agent_vouch", "admin_override"]).optional(),
});

const tutorBetaBodySchema = z.object({
  channel: z.enum(["web", "field_agent", "ussd"]).optional().default("web"),
});

/**
 * Admin learners: list + detail + consent ledger (S8-05 / S8-09).
 * GET /v1/admin/users
 * GET /v1/admin/users/:userId
 * GET /v1/admin/users/:userId/consents
 * POST /v1/admin/users/:userId/consents/tutor-beta — Tutor beta opt-in (S10-06)
 * PATCH /v1/admin/users/:userId/notes — agent notes (S9-04)
 */
export function createAdminUsersRouter(deps: {
  prisma: PrismaClient;
  jwtService: JwtService;
  nodeEnv: string;
  dispatchKey?: string;
  identity?: IdentityService;
  tutorConfig?: TutorBetaConfig;
}): Router {
  const router = Router();
  const auth = createAuthMiddleware(deps.jwtService);
  const gate = requireAdminDispatchKey({
    nodeEnv: deps.nodeEnv,
    dispatchKey: deps.dispatchKey,
  });
  const admin = [auth, requireAccessToken, requireConsoleRole, gate] as const;
  const fullAdmin = [auth, requireAccessToken, requireAdminRole, gate] as const;

  router.get("/", ...admin, async (req, res, next) => {
    try {
      const query = listQuerySchema.parse(req.query);
      const cohort = await resolveCohortLearnerIds(deps.prisma, req.auth);
      const where: Prisma.UserWhereInput = {
        userType: { notIn: ["admin", "field_agent"] },
      };
      if (cohort) {
        where.id = { in: cohort };
      }

      if (query.status) {
        where.status = query.status;
      }
      if (query.countyId) {
        where.countyId = query.countyId;
      }
      if (query.q) {
        where.OR = [
          { fullName: { contains: query.q, mode: "insensitive" } },
          { msisdn: { contains: query.q } },
        ];
      }
      if (query.enrolmentStatus === "none") {
        where.enrolments = { none: {} };
      } else if (query.enrolmentStatus) {
        where.enrolments = { some: { status: query.enrolmentStatus } };
      }

      const skip = (query.page - 1) * query.pageSize;
      const [total, users] = await Promise.all([
        deps.prisma.user.count({ where }),
        deps.prisma.user.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take: query.pageSize,
          select: {
            id: true,
            msisdn: true,
            fullName: true,
            userType: true,
            status: true,
            whatsappOptedIn: true,
            registrationChannel: true,
            countyId: true,
            createdAt: true,
            county: { select: { id: true, name: true } },
            enrolments: {
              where: { status: "active" },
              take: 1,
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                status: true,
                courseId: true,
                currentWeek: true,
                currentLesson: true,
                course: { select: { title: true } },
              },
            },
          },
        }),
      ]);

      res.json({
        page: query.page,
        pageSize: query.pageSize,
        total,
        users: users.map((u) => {
          const enrolment = u.enrolments[0] ?? null;
          return {
            id: u.id,
            msisdn: u.msisdn,
            fullName: u.fullName,
            userType: u.userType,
            status: u.status,
            whatsappOptedIn: u.whatsappOptedIn,
            registrationChannel: u.registrationChannel,
            countyId: u.countyId,
            countyName: u.county?.name ?? null,
            createdAt: u.createdAt.toISOString(),
            activeEnrolment: enrolment
              ? {
                  id: enrolment.id,
                  status: enrolment.status,
                  courseId: enrolment.courseId,
                  courseTitle: enrolment.course.title,
                  currentWeek: enrolment.currentWeek,
                  currentLesson: enrolment.currentLesson,
                }
              : null,
          };
        }),
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:userId/consents", ...admin, async (req, res, next) => {
    try {
      const userId = String(req.params.userId);
      await assertLearnerInCohort(deps.prisma, req.auth, userId);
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

  router.post("/:userId/consents/tutor-beta", ...fullAdmin, async (req, res, next) => {
    try {
      if (!deps.tutorConfig) {
        res.status(501).json({ error: "tutor_beta_unavailable" });
        return;
      }
      const userId = String(req.params.userId);
      await assertLearnerInCohort(deps.prisma, req.auth, userId);
      const body = tutorBetaBodySchema.parse(req.body ?? {});
      const result = await grantTutorBetaConsent({
        prisma: deps.prisma,
        userId,
        channel: body.channel,
        config: deps.tutorConfig,
      });
      res.status(result.alreadyGranted ? 200 : 201).json({
        userId,
        consentType: "tutor_beta",
        consentId: result.consentId,
        alreadyGranted: result.alreadyGranted,
        policyVersion: CONSENT_POLICY_VERSION,
      });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:userId/notes", ...admin, async (req, res, next) => {
    try {
      const userId = String(req.params.userId);
      await assertLearnerInCohort(deps.prisma, req.auth, userId);
      const body = notesBodySchema.parse(req.body);
      const existing = await deps.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });
      if (!existing) {
        throw new NotFoundError("User not found");
      }

      const notes =
        body.adminNotes === null
          ? null
          : body.adminNotes.trim() === ""
            ? null
            : body.adminNotes.trim();

      const updated = await deps.prisma.user.update({
        where: { id: userId },
        data: { adminNotes: notes },
        select: { id: true, adminNotes: true },
      });

      res.json({
        userId: updated.id,
        adminNotes: updated.adminNotes,
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:userId", ...admin, async (req, res, next) => {
    try {
      const userId = String(req.params.userId);
      await assertLearnerInCohort(deps.prisma, req.auth, userId);
      const user = await deps.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          msisdn: true,
          fullName: true,
          userType: true,
          status: true,
          whatsappOptedIn: true,
          isVerified: true,
          registrationChannel: true,
          adminNotes: true,
          countyId: true,
          subcountyId: true,
          wardId: true,
          createdAt: true,
          county: { select: { id: true, name: true } },
          subcounty: { select: { id: true, name: true } },
          ward: { select: { id: true, name: true } },
          enrolments: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              status: true,
              courseId: true,
              currentWeek: true,
              currentLesson: true,
              createdAt: true,
              updatedAt: true,
              course: { select: { id: true, title: true, slug: true } },
            },
          },
          consentLogs: {
            orderBy: { grantedAt: "asc" },
            select: {
              id: true,
              consentType: true,
              policyVersion: true,
              channel: true,
              grantedAt: true,
            },
          },
        },
      });
      if (!user) {
        throw new NotFoundError("User not found");
      }

      const [lessonsDelivered, lessonsConfirmed, quizAttempts, certificates] = await Promise.all([
        deps.prisma.lessonLog.count({
          where: { userId, deliveredAt: { not: null } },
        }),
        deps.prisma.lessonLog.count({
          where: { userId, readConfirmedAt: { not: null } },
        }),
        deps.prisma.quizAttempt.count({ where: { userId } }),
        deps.prisma.certificate.findMany({
          where: { userId },
          select: {
            id: true,
            certificateCode: true,
            courseId: true,
            issuedAt: true,
            course: { select: { title: true } },
          },
        }),
      ]);

      res.json({
        user: {
          id: user.id,
          msisdn: user.msisdn,
          fullName: user.fullName,
          userType: user.userType,
          status: user.status,
          whatsappOptedIn: user.whatsappOptedIn,
          isVerified: user.isVerified,
          registrationChannel: user.registrationChannel,
          adminNotes: user.adminNotes,
          countyId: user.countyId,
          countyName: user.county?.name ?? null,
          subcountyId: user.subcountyId,
          subcountyName: user.subcounty?.name ?? null,
          wardId: user.wardId,
          wardName: user.ward?.name ?? null,
          createdAt: user.createdAt.toISOString(),
        },
        enrolments: user.enrolments.map((e) => ({
          id: e.id,
          status: e.status,
          courseId: e.courseId,
          courseTitle: e.course.title,
          courseSlug: e.course.slug,
          currentWeek: e.currentWeek,
          currentLesson: e.currentLesson,
          createdAt: e.createdAt.toISOString(),
          updatedAt: e.updatedAt.toISOString(),
        })),
        progress: {
          lessonsDelivered,
          lessonsConfirmed,
          quizAttempts,
        },
        consents: user.consentLogs.map((c) => ({
          id: c.id,
          consentType: c.consentType,
          policyVersion: c.policyVersion,
          channel: c.channel,
          grantedAt: c.grantedAt.toISOString(),
        })),
        certificates: certificates.map((c) => ({
          id: c.id,
          certificateCode: c.certificateCode,
          courseId: c.courseId,
          courseTitle: c.course.title,
          issuedAt: c.issuedAt.toISOString(),
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  /** Admin MSISDN change after identity recovery vouch (ADR-002 / S10-05). */
  router.patch("/:userId/msisdn", ...fullAdmin, async (req, res, next) => {
    try {
      if (!deps.identity) {
        res.status(501).json({ error: "identity_service_unavailable" });
        return;
      }
      const userId = String(req.params.userId);
      const body = msisdnBodySchema.parse(req.body);
      const changedBy = typeof req.auth?.sub === "string" ? req.auth.sub : "admin";
      const user = await deps.identity.changeMsisdn({
        userId,
        newMsisdn: body.newMsisdn,
        changedBy,
        reason: body.reason,
        recoveryLogId: body.recoveryLogId,
        method: body.method,
      });
      res.json({
        user: {
          id: user.id,
          msisdn: user.msisdn,
          fullName: user.fullName,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
