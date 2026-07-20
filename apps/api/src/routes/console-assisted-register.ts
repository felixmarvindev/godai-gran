/**
 * Field-agent assisted registration + co-op batch (S10-05).
 * OTP to learner phone → register (field_agent channel + consent) → enrol → cohort.
 */

import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import {
  ConflictError,
  normalizeMsisdn,
  registerUserSchema,
  ValidationError,
  type IdentityService,
  type JwtService,
} from "@godai/platform-kernel";
import type { EnrolmentService } from "@godai/gran";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import { requireAdminDispatchKey, requireConsoleRole } from "../middleware/admin-access.js";

const learnerProfileSchema = registerUserSchema.omit({ registrationChannel: true }).extend({
  userType: z.enum(["smallholder", "commercial", "agri_youth"]),
  otp: z.string().regex(/^\d{4}$/, "OTP must be 4 digits"),
  courseId: z.string().uuid().optional(),
  consentAck: z.literal(true),
});

const batchSchema = z.object({
  learners: z.array(learnerProfileSchema).min(1).max(50),
  courseId: z.string().uuid().optional(),
});

const vouchSchema = z.object({
  userId: z.string().min(1),
});

async function resolveDefaultCourseId(prisma: PrismaClient): Promise<string | null> {
  const course = await prisma.course.findFirst({
    where: { status: "published" },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  return course?.id ?? null;
}

async function assignToCohort(
  prisma: PrismaClient,
  agentId: string,
  learnerId: string
): Promise<void> {
  await prisma.agentLearner.upsert({
    where: {
      agentId_learnerId: { agentId, learnerId },
    },
    create: {
      agentId,
      learnerId,
      assignedBy: agentId,
      active: true,
    },
    update: {
      active: true,
      assignedBy: agentId,
      assignedAt: new Date(),
    },
  });
}

export function createConsoleAssistedRegisterRouter(deps: {
  prisma: PrismaClient;
  jwtService: JwtService;
  identity: IdentityService;
  enrolmentService: EnrolmentService;
  nodeEnv: string;
  dispatchKey?: string;
}): Router {
  const router = Router();
  const auth = createAuthMiddleware(deps.jwtService);
  const gate = requireAdminDispatchKey({
    nodeEnv: deps.nodeEnv,
    dispatchKey: deps.dispatchKey,
  });
  const console = [auth, requireAccessToken, requireConsoleRole, gate] as const;

  async function registerOne(
    body: z.infer<typeof learnerProfileSchema>,
    agentId: string,
    defaultCourseId: string | null
  ) {
    const msisdn = normalizeMsisdn(body.msisdn);
    const verified = await deps.identity.verifyOtp(msisdn, body.otp);
    if (verified.purpose !== "registration") {
      throw new ConflictError("MSISDN already registered");
    }

    const user = await deps.identity.register(
      {
        msisdn,
        fullName: body.fullName,
        nationalId: body.nationalId,
        countyId: body.countyId,
        subcountyId: body.subcountyId,
        wardId: body.wardId,
        userType: body.userType,
        registrationChannel: "field_agent",
        whatsappOptedIn: body.whatsappOptedIn,
      },
      msisdn
    );

    await assignToCohort(deps.prisma, agentId, user.id);

    const courseId = body.courseId ?? defaultCourseId;
    let enrolmentId: string | null = null;
    if (courseId) {
      const enrolment = await deps.enrolmentService.enrol(user.id, courseId);
      enrolmentId = enrolment.id;
    }

    return {
      userId: user.id,
      msisdn: user.msisdn,
      fullName: user.fullName,
      registrationChannel: user.registrationChannel,
      enrolmentId,
      cohortAssigned: true,
    };
  }

  router.post("/assisted-register", ...console, async (req, res, next) => {
    try {
      const body = learnerProfileSchema.parse(req.body);
      const agentId = req.auth?.sub;
      if (!agentId) {
        throw new ValidationError("Missing agent identity");
      }

      const defaultCourseId = await resolveDefaultCourseId(deps.prisma);
      const result = await registerOne(body, agentId, defaultCourseId);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post("/assisted-register/batch", ...console, async (req, res, next) => {
    try {
      const body = batchSchema.parse(req.body);
      const agentId = req.auth?.sub;
      if (!agentId) {
        throw new ValidationError("Missing agent identity");
      }
      const defaultCourseId = body.courseId ?? (await resolveDefaultCourseId(deps.prisma));

      const results: Array<
        | { index: number; ok: true; result: Awaited<ReturnType<typeof registerOne>> }
        | { index: number; ok: false; error: string }
      > = [];

      for (let i = 0; i < body.learners.length; i += 1) {
        const learner = body.learners[i]!;
        try {
          const result = await registerOne(
            {
              ...learner,
              courseId: learner.courseId ?? body.courseId,
            },
            agentId,
            defaultCourseId
          );
          results.push({ index: i, ok: true, result });
        } catch (error) {
          const message = error instanceof Error ? error.message : "failed";
          results.push({ index: i, ok: false, error: message });
        }
      }

      const succeeded = results.filter((r) => r.ok).length;
      res.status(207).json({
        total: body.learners.length,
        succeeded,
        failed: body.learners.length - succeeded,
        results,
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/identity-recovery/vouch", ...console, async (req, res, next) => {
    try {
      const body = vouchSchema.parse(req.body);
      const agentId = req.auth?.sub;
      if (!agentId) {
        throw new ValidationError("Missing agent identity");
      }
      const log = await deps.identity.recordAgentVouch({
        userId: body.userId,
        agentId,
      });
      res.status(201).json({ recovery: log });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
