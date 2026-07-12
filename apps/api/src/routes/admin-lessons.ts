import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import type { MetaWhatsAppSender, SmsAdapter } from "@godai/channels";
import {
  CourseRepository,
  EnrolmentRepository,
  LessonDeliveryService,
  LessonLogRepository,
  LessonRepository,
} from "@godai/gran";
import type { JwtService } from "@godai/platform-kernel";
import { UnauthorizedError, ValidationError } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import type { SmsAllowlistPolicy } from "../notifications/sms-allowlist.js";
import { pushLessonToUser, type LessonPushResult } from "../notifications/lesson-push.js";

const dispatchBodySchema = z.object({
  /** Dispatch for one user; omit to dispatch all active enrolments. */
  userId: z.string().uuid().optional(),
  /** When true (default for manual), ignore weekend schedule. */
  respectWeekdaySchedule: z.boolean().optional().default(false),
});

export type LessonDispatchDeps = {
  prisma: PrismaClient;
  jwtService: JwtService;
  smsAdapter: SmsAdapter | null;
  allowlistPolicy: SmsAllowlistPolicy;
  nodeEnv: string;
  /** Required in production; optional elsewhere for Gate 2. */
  dispatchKey?: string;
  whatsappSender?: MetaWhatsAppSender | null;
};

function summarizePush(result: LessonPushResult) {
  const userId = result.delivery.enrolment.userId;
  return {
    userId,
    channel: result.channel,
    status: result.delivery.status,
    ...(result.delivery.status === "skipped"
      ? { reason: result.delivery.reason }
      : {
          lessonId: result.delivery.lesson.id,
          lessonNumber: result.delivery.lesson.lessonNumber,
          outboxId: result.outboxId,
          smsFallbackOutboxId: result.smsFallbackOutboxId,
        }),
  };
}

/**
 * POST /v1/admin/lessons/dispatch — Gate 2 manual trigger (S4-07).
 * Non-production: access JWT.
 * Production: access JWT + `x-lesson-dispatch-key` matching LESSON_DISPATCH_KEY.
 */
export function createAdminLessonsRouter(deps: LessonDispatchDeps): Router {
  const router = Router();
  const auth = createAuthMiddleware(deps.jwtService);
  const enrolmentRepo = new EnrolmentRepository(deps.prisma);
  const deliveryService = new LessonDeliveryService(
    new CourseRepository(deps.prisma),
    enrolmentRepo,
    new LessonRepository(deps.prisma),
    new LessonLogRepository(deps.prisma)
  );

  router.post("/dispatch", auth, requireAccessToken, async (req, res, next) => {
    try {
      if (deps.nodeEnv === "production") {
        if (!deps.dispatchKey) {
          throw new UnauthorizedError("Lesson dispatch is not configured for production");
        }
        const key = req.header("x-lesson-dispatch-key");
        if (key !== deps.dispatchKey) {
          throw new UnauthorizedError("Invalid lesson dispatch key");
        }
      }

      const body = dispatchBodySchema.parse(req.body ?? {});
      const started = Date.now();

      const userIds = body.userId
        ? [body.userId]
        : await enrolmentRepo.listActiveEnrolmentUserIds();

      if (userIds.length === 0) {
        throw new ValidationError("No active enrolments to dispatch");
      }

      const results = [];
      for (const userId of userIds) {
        const push = await pushLessonToUser(
          deps.prisma,
          deliveryService,
          deps.smsAdapter,
          deps.allowlistPolicy,
          userId,
          {
            respectWeekdaySchedule: body.respectWeekdaySchedule,
            whatsappSender: deps.whatsappSender ?? null,
          }
        );
        results.push(summarizePush(push));
      }

      res.status(200).json({
        dispatched: results.length,
        elapsedMs: Date.now() - started,
        results,
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
