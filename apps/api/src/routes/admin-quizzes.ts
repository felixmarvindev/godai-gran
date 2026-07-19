import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import type { SmsAdapter, WhatsAppSender } from "@godai/channels";
import {
  AVOCADO_COURSE_SLUG,
  QuizAttemptRepository,
  QuizRepository,
  RemediationService,
} from "@godai/gran";
import type { JwtService, LlmClient } from "@godai/platform-kernel";
import { NotFoundError, ValidationError } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import { requireAdminDispatchKey, requireAdminRole } from "../middleware/admin-access.js";
import type { SmsAllowlistPolicy } from "../notifications/sms-allowlist.js";
import {
  buildWeekBlockedMessage,
  notifyRetestUnlocked,
  notifyWeekBlocked,
} from "../notifications/week-blocked.js";
import { AVOCADO_WEEK_TOPICS, DEFAULT_COURSE_OVERVIEW } from "../content/course-context.js";
import { generateMcqDrafts, questionContentChanged } from "../content/generate-mcq.js";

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

const unlockBodySchema = z.object({
  userId: z.string().uuid(),
  quizId: z.string().uuid().optional(),
  courseId: z.string().uuid().optional(),
  weekNumber: z.coerce.number().int().min(1).max(10).optional(),
  notify: z.boolean().optional().default(true),
});

const generateBodySchema = z.object({
  courseId: z.string().uuid().optional(),
});

/**
 * Admin quizzes: blocked list/notify (S6-11) + question patch (S6-12) + MCQ generate (S8-13).
 */
export function createAdminQuizzesRouter(deps: {
  prisma: PrismaClient;
  jwtService: JwtService;
  nodeEnv: string;
  dispatchKey?: string;
  smsAdapter?: SmsAdapter | null;
  allowlistPolicy?: SmsAllowlistPolicy;
  whatsappSender?: WhatsAppSender | null;
  llmClient?: LlmClient | null;
  courseOverview?: string;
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

  /** S9-05: Admin override — unlock one supervised retest without full recap. */
  router.post("/blocked/unlock", ...admin, async (req, res, next) => {
    try {
      const body = unlockBodySchema.parse(req.body ?? {});
      const remediation = new RemediationService(deps.prisma);

      let quizId = body.quizId;
      if (!quizId) {
        const blocked = await attempts.listBlockedLearners({
          courseId: body.courseId,
          weekNumber: body.weekNumber,
        });
        const match = blocked.find((b) => b.userId === body.userId);
        if (!match) {
          throw new NotFoundError("No blocked week found for user with given filters");
        }
        quizId = match.quizId;
      }

      const plan = await remediation.adminUnlockRetest(body.userId, quizId);
      let notifyResult = null;
      if (body.notify) {
        notifyResult = await notifyRetestUnlocked(
          deps.prisma,
          deps.smsAdapter ?? null,
          allowlistPolicy,
          {
            userId: body.userId,
            quizId: plan.quizId,
            weekNumber: plan.weekNumber,
          },
          { whatsappSender: deps.whatsappSender ?? null }
        );
      }

      res.json({
        plan: {
          id: plan.id,
          userId: plan.userId,
          quizId: plan.quizId,
          weekNumber: plan.weekNumber,
          status: plan.status,
          unlockedAt: plan.unlockedAt?.toISOString() ?? null,
        },
        notify: notifyResult,
      });
    } catch (error) {
      next(error);
    }
  });

  /** S8-13: Generate 5 MCQ candidates from week lesson bodies into existing slots. */
  router.post("/weeks/:weekNumber/generate", ...admin, async (req, res, next) => {
    try {
      const weekNumber = z.coerce.number().int().min(1).max(10).parse(req.params.weekNumber);
      const body = generateBodySchema.parse(req.body ?? {});

      let courseId = body.courseId;
      if (!courseId) {
        const course = await deps.prisma.course.findUnique({
          where: { slug: AVOCADO_COURSE_SLUG },
          select: { id: true },
        });
        if (!course) {
          throw new NotFoundError("Avocado course not found");
        }
        courseId = course.id;
      }

      const quiz = await quizzes.findQuizByCourseWeek(courseId, weekNumber);
      if (!quiz) {
        throw new NotFoundError(`Quiz for week ${weekNumber} not found`);
      }

      const existingQuestions = await quizzes.listQuestions(quiz.id);
      if (existingQuestions.length !== 5) {
        throw new ValidationError(`Expected 5 question slots for week ${weekNumber}`);
      }

      const lessons = await deps.prisma.lesson.findMany({
        where: {
          courseId,
          weekNumber,
          OR: [{ status: "published" }, { status: "draft" }],
        },
        orderBy: { lessonNumber: "asc" },
        select: { id: true, title: true, bodyText: true, status: true },
      });

      const weekTopic = AVOCADO_WEEK_TOPICS[weekNumber] ?? `Week ${weekNumber}`;
      const generation = await generateMcqDrafts(
        {
          weekNumber,
          weekTopic,
          courseOverview: deps.courseOverview ?? DEFAULT_COURSE_OVERVIEW,
          lessons: lessons.map((l) => ({ title: l.title, bodyText: l.bodyText })),
        },
        deps.llmClient ?? null
      );

      const updated = [];
      for (const draft of generation.questions) {
        const slot = existingQuestions.find((q) => q.position === draft.position);
        if (!slot) continue;
        const saved = await quizzes.updateQuestion(slot.id, {
          prompt: draft.prompt,
          options: draft.options,
        });
        if (saved) {
          updated.push({
            id: saved.id,
            position: saved.position,
            prompt: saved.prompt,
            options: saved.options,
          });
        }
      }

      await deps.prisma.auditEvent.create({
        data: {
          actorType: "admin",
          actorId: req.auth?.sub ?? null,
          action: "admin.quiz.mcq_generated",
          resourceType: "quiz",
          resourceId: quiz.id,
          payloadJson: {
            weekNumber,
            courseId,
            provider: generation.provider,
            model: generation.model,
            sourceLessonIds: lessons.map((l) => l.id),
            questions: updated,
          },
        },
      });

      res.json({
        weekNumber,
        questions: updated,
        generation: {
          provider: generation.provider,
          model: generation.model,
          sourceLessonIds: lessons.map((l) => l.id),
        },
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/weeks/:weekNumber/edit-rate", ...admin, async (req, res, next) => {
    try {
      const weekNumber = z.coerce.number().int().min(1).max(10).parse(req.params.weekNumber);
      const events = await deps.prisma.auditEvent.findMany({
        where: {
          action: { in: ["admin.quiz.mcq_generated", "admin.quiz.mcq_reviewed"] },
        },
        orderBy: { createdAt: "desc" },
        take: 500,
      });

      let generated = 0;
      let reviewed = 0;
      let edited = 0;
      for (const ev of events) {
        const payload = ev.payloadJson as {
          weekNumber?: number;
          questions?: unknown[];
          edited?: boolean;
        } | null;
        if (!payload || payload.weekNumber !== weekNumber) continue;
        if (ev.action === "admin.quiz.mcq_generated") {
          generated += Array.isArray(payload.questions) ? payload.questions.length : 5;
        }
        if (ev.action === "admin.quiz.mcq_reviewed") {
          reviewed += 1;
          if (payload.edited) edited += 1;
        }
      }

      res.json({
        weekNumber,
        generated,
        reviewed,
        edited,
        editRate: reviewed === 0 ? null : edited / reviewed,
      });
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

      const before = await quizzes.findQuestionById(questionId);
      if (!before) {
        throw new NotFoundError("Quiz question not found");
      }

      const updated = await quizzes.updateQuestion(questionId, body);
      if (!updated) {
        throw new NotFoundError("Quiz question not found");
      }

      const diff = questionContentChanged(
        { prompt: before.prompt, options: before.options },
        { prompt: updated.prompt, options: updated.options }
      );

      const quiz = await quizzes.findById(updated.quizId);
      await deps.prisma.auditEvent.create({
        data: {
          actorType: "admin",
          actorId: req.auth?.sub ?? null,
          action: "admin.quiz.mcq_reviewed",
          resourceType: "quiz_question",
          resourceId: updated.id,
          payloadJson: {
            questionId: updated.id,
            weekNumber: quiz?.weekNumber ?? null,
            quizId: updated.quizId,
            edited: diff.edited,
            fieldsChanged: diff.fieldsChanged,
          },
        },
      });

      res.json({
        question: {
          id: updated.id,
          quizId: updated.quizId,
          position: updated.position,
          prompt: updated.prompt,
          options: updated.options,
          updatedAt: updated.updatedAt.toISOString(),
        },
        review: diff,
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
