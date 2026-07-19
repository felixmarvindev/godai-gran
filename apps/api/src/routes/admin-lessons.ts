import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import type { WhatsAppSender, SmsAdapter } from "@godai/channels";
import {
  chunkLessonForUssd,
  CourseRepository,
  EnrolmentRepository,
  LessonDeliveryService,
  LessonLogRepository,
  LessonRepository,
  validateLessonForPublish,
} from "@godai/gran";
import type { JwtService, LlmClient } from "@godai/platform-kernel";
import { NotFoundError, ValidationError } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import { requireAdminDispatchKey, requireAdminRole } from "../middleware/admin-access.js";
import type { SmsAllowlistPolicy } from "../notifications/sms-allowlist.js";
import { pushLessonToUser, type LessonPushResult } from "../notifications/lesson-push.js";
import { AVOCADO_WEEK_TOPICS, DEFAULT_COURSE_OVERVIEW } from "../content/course-context.js";
import { expandLessonDraft } from "../content/expand-lesson.js";

const listLessonsSchema = z.object({
  courseId: z.string().uuid().optional(),
  weekNumber: z.coerce.number().int().min(1).max(10).optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  take: z.coerce.number().int().min(1).max(200).optional().default(100),
});

const dispatchBodySchema = z.object({
  /** Dispatch for one user; omit to dispatch all active enrolments. */
  userId: z.string().uuid().optional(),
  /** When true (default for manual), ignore weekend schedule. */
  respectWeekdaySchedule: z.boolean().optional().default(false),
});

const patchLessonSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  bodyText: z.string().min(1).max(20000).optional(),
});

const publishBodySchema = z.object({
  allowShort: z.boolean().optional().default(false),
});

export type LessonDispatchDeps = {
  prisma: PrismaClient;
  jwtService: JwtService;
  smsAdapter: SmsAdapter | null;
  allowlistPolicy: SmsAllowlistPolicy;
  nodeEnv: string;
  /** Required in production; optional elsewhere for Gate 2. */
  dispatchKey?: string;
  whatsappSender?: WhatsAppSender | null;
  /** When null, expand uses deterministic studio draft (S8-12). */
  llmClient?: LlmClient | null;
  courseOverview?: string;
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
 * Admin lessons: dispatch (S4-07) + PATCH/publish content (S6-12).
 * Access JWT with role=admin; production also requires `x-lesson-dispatch-key`.
 */
export function createAdminLessonsRouter(deps: LessonDispatchDeps): Router {
  const router = Router();
  const auth = createAuthMiddleware(deps.jwtService);
  const gate = requireAdminDispatchKey({
    nodeEnv: deps.nodeEnv,
    dispatchKey: deps.dispatchKey,
  });
  const admin = [auth, requireAccessToken, requireAdminRole, gate] as const;
  const enrolmentRepo = new EnrolmentRepository(deps.prisma);
  const lessonRepo = new LessonRepository(deps.prisma);
  const deliveryService = new LessonDeliveryService(
    new CourseRepository(deps.prisma),
    enrolmentRepo,
    lessonRepo,
    new LessonLogRepository(deps.prisma)
  );

  router.get("/", ...admin, async (req, res, next) => {
    try {
      const query = listLessonsSchema.parse(req.query);
      const lessons = await deps.prisma.lesson.findMany({
        where: {
          ...(query.courseId ? { courseId: query.courseId } : {}),
          ...(query.weekNumber ? { weekNumber: query.weekNumber } : {}),
          ...(query.status ? { status: query.status } : {}),
        },
        orderBy: [{ weekNumber: "asc" }, { lessonNumber: "asc" }],
        take: query.take,
        select: {
          id: true,
          courseId: true,
          weekNumber: true,
          lessonNumber: true,
          dayOfWeek: true,
          title: true,
          bodyText: true,
          status: true,
          version: true,
          publishedAt: true,
          updatedAt: true,
        },
      });

      res.json({
        lessons: lessons.map((l) => ({
          id: l.id,
          courseId: l.courseId,
          weekNumber: l.weekNumber,
          lessonNumber: l.lessonNumber,
          dayOfWeek: l.dayOfWeek,
          title: l.title,
          bodyText: l.bodyText,
          status: l.status,
          version: l.version,
          wordCount: l.bodyText.trim().split(/\s+/).filter(Boolean).length,
          publishedAt: l.publishedAt?.toISOString() ?? null,
          updatedAt: l.updatedAt.toISOString(),
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/dispatch", ...admin, async (req, res, next) => {
    try {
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

  router.patch("/:lessonId", ...admin, async (req, res, next) => {
    try {
      const lessonId = String(req.params.lessonId);
      const body = patchLessonSchema.parse(req.body ?? {});
      if (body.title === undefined && body.bodyText === undefined) {
        throw new ValidationError("Provide title and/or bodyText");
      }
      const updated = await lessonRepo.updateContent(lessonId, body);
      if (!updated) {
        throw new NotFoundError("Lesson not found");
      }
      res.json({
        lesson: {
          id: updated.id,
          title: updated.title,
          status: updated.status,
          version: updated.version,
          updatedAt: updated.updatedAt.toISOString(),
        },
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/:lessonId/publish", ...admin, async (req, res, next) => {
    try {
      const lessonId = String(req.params.lessonId);
      const body = publishBodySchema.parse(req.body ?? {});
      const result = await lessonRepo.publish(lessonId, {
        allowShort: body.allowShort,
        chunk: chunkLessonForUssd,
        validate: validateLessonForPublish,
      });
      if (!result.ok) {
        if (result.reason === "Lesson not found") {
          throw new NotFoundError(result.reason);
        }
        throw new ValidationError(result.reason);
      }
      res.json({
        lesson: {
          id: result.lesson.id,
          title: result.lesson.title,
          status: result.lesson.status,
          publishedAt: result.lesson.publishedAt?.toISOString() ?? null,
          version: result.lesson.version,
          wordCount: result.wordCount,
          ussdScreenCount: result.lesson.ussdScreens?.length ?? 0,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  /** S8-12: Expand stub → 160–300 word draft (LLM or deterministic fallback). */
  router.post("/:lessonId/expand", ...admin, async (req, res, next) => {
    try {
      const lessonId = String(req.params.lessonId);
      const existing = await lessonRepo.findById(lessonId);
      if (!existing) {
        throw new NotFoundError("Lesson not found");
      }

      const weekTopic = AVOCADO_WEEK_TOPICS[existing.weekNumber] ?? `Week ${existing.weekNumber}`;
      const expansion = await expandLessonDraft(
        {
          title: existing.title,
          stubBody: existing.bodyText,
          weekNumber: existing.weekNumber,
          weekTopic,
          courseOverview: deps.courseOverview ?? DEFAULT_COURSE_OVERVIEW,
        },
        deps.llmClient ?? null
      );

      const updated = await lessonRepo.updateContent(lessonId, {
        bodyText: expansion.bodyText,
      });
      if (!updated) {
        throw new NotFoundError("Lesson not found");
      }

      res.json({
        lesson: {
          id: updated.id,
          title: updated.title,
          bodyText: updated.bodyText,
          status: updated.status,
          version: updated.version,
          wordCount: expansion.wordCount,
          updatedAt: updated.updatedAt.toISOString(),
        },
        expansion: {
          provider: expansion.provider,
          model: expansion.model,
          wordCount: expansion.wordCount,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
