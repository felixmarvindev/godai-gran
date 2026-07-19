import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import type { SmsAdapter, WhatsAppSender } from "@godai/channels";
import { QuizAttemptRepository, QuizRepository } from "@godai/gran";
import type { JwtService } from "@godai/platform-kernel";
import { NotFoundError, ValidationError } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import { requireAdminDispatchKey, requireAdminRole } from "../middleware/admin-access.js";
import type { SmsAllowlistPolicy } from "../notifications/sms-allowlist.js";
import { buildWeekBlockedMessage, notifyWeekBlocked } from "../notifications/week-blocked.js";

const listQuestionsSchema = z.object({
  courseId: z.string().uuid().optional(),
  weekNumber: z.coerce.number().int().min(1).max(10).optional(),
  take: z.coerce.number().int().min(1).max(500).optional().default(200),
});

const listQuerySchema = z.object({
  courseId: z.string().uuid().optional(),
  weekNumber: z.coerce.number().int().min(1).max(10).optional(),
});

const notifyBodySchema = z.object({
  userId: z.string().uuid().optional(),
  courseId: z.string().uuid().optional(),
  weekNumber: z.coerce.number().int().min(1).max(10).optional(),
  /** When true, notify every currently blocked learner matching filters. */
  all: z.boolean().optional().default(false),
});

const optionSchema = z.object({
  label: z.string().min(1).max(4),
  text: z.string().min(1).max(200),
  isCorrect: z.boolean(),
});

const patchQuestionSchema = z.object({
  prompt: z.string().min(1).max(500).optional(),
  options: z.array(optionSchema).min(2).max(6).optional(),
});

/**
 * Admin quizzes: blocked list/notify (S6-11) + question patch (S6-12).
 */
export function createAdminQuizzesRouter(deps: {
  prisma: PrismaClient;
  jwtService: JwtService;
  nodeEnv: string;
  dispatchKey?: string;
  smsAdapter?: SmsAdapter | null;
  allowlistPolicy?: SmsAllowlistPolicy;
  whatsappSender?: WhatsAppSender | null;
}): Router {
  const allowlistPolicy = deps.allowlistPolicy ?? {
    nodeEnv: deps.nodeEnv,
    allowlist: [],
  };
  const router = Router();
  const auth = createAuthMiddleware(deps.jwtService);
  const gate = requireAdminDispatchKey({
    nodeEnv: deps.nodeEnv,
    dispatchKey: deps.dispatchKey,
  });
  const admin = [auth, requireAccessToken, requireAdminRole, gate] as const;
  const attempts = new QuizAttemptRepository(deps.prisma);
  const quizzes = new QuizRepository(deps.prisma);

  router.get("/questions", ...admin, async (req, res, next) => {
    try {
      const query = listQuestionsSchema.parse(req.query);
      const quizRows = await deps.prisma.quiz.findMany({
        where: {
          ...(query.courseId ? { courseId: query.courseId } : {}),
          ...(query.weekNumber ? { weekNumber: query.weekNumber } : {}),
        },
        orderBy: { weekNumber: "asc" },
        select: { id: true, courseId: true, weekNumber: true },
      });

      const questions = [];
      for (const quiz of quizRows) {
        const listed = await quizzes.listQuestions(quiz.id);
        for (const q of listed) {
          questions.push({
            id: q.id,
            quizId: q.quizId,
            weekNumber: quiz.weekNumber,
            courseId: quiz.courseId,
            position: q.position,
            prompt: q.prompt,
            options: q.options,
            updatedAt: q.updatedAt.toISOString(),
          });
          if (questions.length >= query.take) break;
        }
        if (questions.length >= query.take) break;
      }

      res.json({ questions });
    } catch (error) {
      next(error);
    }
  });

  router.get("/blocked", ...admin, async (req, res, next) => {
    try {
      const query = listQuerySchema.parse(req.query);
      const blocked = await attempts.listBlockedLearners({
        courseId: query.courseId,
        weekNumber: query.weekNumber,
      });

      const userIds = [...new Set(blocked.map((b) => b.userId))];
      const users = await deps.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, msisdn: true, fullName: true },
      });
      const userById = new Map(users.map((u) => [u.id, u]));

      res.json({
        blocked: blocked.map((b) => {
          const user = userById.get(b.userId);
          return {
            ...b,
            msisdn: user?.msisdn ?? null,
            fullName: user?.fullName ?? null,
            message: buildWeekBlockedMessage({
              fullName: user?.fullName ?? "Learner",
              weekNumber: b.weekNumber,
            }),
          };
        }),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/blocked/notify", ...admin, async (req, res, next) => {
    try {
      const body = notifyBodySchema.parse(req.body ?? {});
      if (!body.all && !body.userId) {
        throw new ValidationError("Provide userId or set all=true");
      }

      let targets = await attempts.listBlockedLearners({
        courseId: body.courseId,
        weekNumber: body.weekNumber,
      });
      if (body.userId) {
        targets = targets.filter((t) => t.userId === body.userId);
        if (targets.length === 0) {
          throw new NotFoundError("No blocked week found for user with given filters");
        }
      }

      const notified = [];
      for (const target of targets) {
        const result = await notifyWeekBlocked(
          deps.prisma,
          deps.smsAdapter ?? null,
          allowlistPolicy,
          {
            userId: target.userId,
            courseId: target.courseId,
            weekNumber: target.weekNumber,
            quizId: target.quizId,
          },
          { whatsappSender: deps.whatsappSender ?? null }
        );
        notified.push(result);
      }

      res.json({ notified: notified.length, results: notified });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/questions/:questionId", ...admin, async (req, res, next) => {
    try {
      const questionId = String(req.params.questionId);
      const body = patchQuestionSchema.parse(req.body ?? {});
      if (body.prompt === undefined && body.options === undefined) {
        throw new ValidationError("Provide prompt and/or options");
      }
      if (body.options) {
        const correctCount = body.options.filter((o) => o.isCorrect).length;
        if (correctCount !== 1) {
          throw new ValidationError("Exactly one option must be isCorrect=true");
        }
      }

      const updated = await quizzes.updateQuestion(questionId, body);
      if (!updated) {
        throw new NotFoundError("Quiz question not found");
      }

      res.json({
        question: {
          id: updated.id,
          quizId: updated.quizId,
          position: updated.position,
          prompt: updated.prompt,
          options: updated.options,
          updatedAt: updated.updatedAt.toISOString(),
        },
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
