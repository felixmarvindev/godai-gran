import { Router } from "express";
import { z } from "zod";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { JwtService } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import { requireAdminDispatchKey, requireConsoleRole } from "../middleware/admin-access.js";
import { resolveCohortLearnerIds } from "../middleware/cohort-scope.js";

const levelSchema = z.enum(["low", "medium", "high"]);

const listQuerySchema = z.object({
  level: z
    .string()
    .optional()
    .transform((raw) => {
      if (!raw?.trim()) return ["medium", "high"];
      return raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    })
    .pipe(z.array(levelSchema).min(1)),
  countyId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(25),
});

const exportQuerySchema = listQuerySchema.omit({ page: true, pageSize: true }).extend({
  limit: z.coerce.number().int().min(1).max(5000).optional().default(2000),
});

export type RiskQueueSignals = {
  inactiveDays?: number | null;
  confirmationLagDays?: number | null;
  quizFailCount?: number;
  hasBlockedWeek?: boolean;
  pauseCount?: number;
  currentlyPaused?: boolean;
};

export type RiskQueueRowInput = {
  id: string;
  enrolmentId: string;
  userId: string;
  level: "low" | "medium" | "high";
  score: number;
  signalsJson: unknown;
  scoredAt: Date;
  user: {
    id: string;
    msisdn: string;
    fullName: string;
    status: string;
    adminNotes: string | null;
    countyId: number | null;
    county: { id: number; name: string } | null;
  };
  enrolment: {
    id: string;
    status: string;
    currentWeek: number;
    currentLesson: number;
    course: { title: string } | null;
  };
};

export type RiskQueueItem = {
  scoreId: string;
  enrolmentId: string;
  userId: string;
  msisdn: string;
  fullName: string;
  userStatus: string;
  countyId: number | null;
  countyName: string | null;
  level: "low" | "medium" | "high";
  score: number;
  inactiveDays: number | null;
  lastActivityAt: string | null;
  scoredAt: string;
  enrolmentStatus: string;
  courseTitle: string | null;
  currentWeek: number;
  currentLesson: number;
  agentNotes: string | null;
};

function asSignals(json: unknown): RiskQueueSignals {
  if (typeof json !== "object" || json === null) return {};
  return json as RiskQueueSignals;
}

export function lastActivityFromScore(
  scoredAt: Date,
  inactiveDays: number | null | undefined
): Date | null {
  if (inactiveDays == null || !Number.isFinite(inactiveDays)) return null;
  const ms = scoredAt.getTime() - Math.max(0, inactiveDays) * 24 * 60 * 60 * 1000;
  return new Date(ms);
}

export function mapRiskQueueRow(row: RiskQueueRowInput): RiskQueueItem {
  const signals = asSignals(row.signalsJson);
  const inactiveDays =
    typeof signals.inactiveDays === "number" && Number.isFinite(signals.inactiveDays)
      ? signals.inactiveDays
      : null;
  const last = lastActivityFromScore(row.scoredAt, inactiveDays);
  return {
    scoreId: row.id,
    enrolmentId: row.enrolmentId,
    userId: row.userId,
    msisdn: row.user.msisdn,
    fullName: row.user.fullName,
    userStatus: row.user.status,
    countyId: row.user.countyId,
    countyName: row.user.county?.name ?? null,
    level: row.level,
    score: row.score,
    inactiveDays,
    lastActivityAt: last ? last.toISOString() : null,
    scoredAt: row.scoredAt.toISOString(),
    enrolmentStatus: row.enrolment.status,
    courseTitle: row.enrolment.course?.title ?? null,
    currentWeek: row.enrolment.currentWeek,
    currentLesson: row.enrolment.currentLesson,
    agentNotes: row.user.adminNotes,
  };
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value == null ? "" : String(value);
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function riskQueueToCsv(items: RiskQueueItem[]): string {
  const header = [
    "score",
    "level",
    "full_name",
    "msisdn",
    "county",
    "inactive_days",
    "last_activity_at",
    "enrolment_status",
    "course_title",
    "week",
    "lesson",
    "agent_notes",
    "scored_at",
    "user_id",
    "enrolment_id",
  ];
  const lines = [header.join(",")];
  for (const item of items) {
    lines.push(
      [
        item.score,
        item.level,
        escapeCsvCell(item.fullName),
        escapeCsvCell(item.msisdn),
        escapeCsvCell(item.countyName),
        item.inactiveDays ?? "",
        item.lastActivityAt ?? "",
        item.enrolmentStatus,
        escapeCsvCell(item.courseTitle),
        item.currentWeek,
        item.currentLesson,
        escapeCsvCell(item.agentNotes),
        item.scoredAt,
        item.userId,
        item.enrolmentId,
      ].join(",")
    );
  }
  return `${lines.join("\n")}\n`;
}

const scoreInclude = {
  user: {
    select: {
      id: true,
      msisdn: true,
      fullName: true,
      status: true,
      adminNotes: true,
      countyId: true,
      county: { select: { id: true, name: true } },
    },
  },
  enrolment: {
    select: {
      id: true,
      status: true,
      currentWeek: true,
      currentLesson: true,
      course: { select: { title: true } },
    },
  },
} as const;

function buildWhere(
  query: {
    level: Array<"low" | "medium" | "high">;
    countyId?: number;
  },
  cohortLearnerIds: string[] | null
): Prisma.EngagementRiskScoreWhereInput {
  const where: Prisma.EngagementRiskScoreWhereInput = {
    level: { in: query.level },
  };
  if (cohortLearnerIds) {
    where.userId = { in: cohortLearnerIds };
  }
  if (query.countyId) {
    where.user = {
      ...(typeof where.user === "object" && where.user !== null ? where.user : {}),
      countyId: query.countyId,
    };
  }
  return where;
}

/**
 * Admin risk triage queue (S9-04).
 * GET /v1/admin/risk-queue
 * GET /v1/admin/risk-queue/export
 */
export function createAdminRiskQueueRouter(deps: {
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
  const admin = [auth, requireAccessToken, requireConsoleRole, gate] as const;

  router.get("/", ...admin, async (req, res, next) => {
    try {
      const query = listQuerySchema.parse(req.query);
      const cohort = await resolveCohortLearnerIds(deps.prisma, req.auth);
      const where = buildWhere(query, cohort);
      const skip = (query.page - 1) * query.pageSize;

      const [total, rows, grouped] = await Promise.all([
        deps.prisma.engagementRiskScore.count({ where }),
        deps.prisma.engagementRiskScore.findMany({
          where,
          orderBy: [{ score: "desc" }, { scoredAt: "desc" }],
          skip,
          take: query.pageSize,
          include: scoreInclude,
        }),
        deps.prisma.engagementRiskScore.groupBy({
          by: ["level"],
          where,
          _count: { _all: true },
        }),
      ]);

      const counts = { low: 0, medium: 0, high: 0 };
      for (const g of grouped) {
        if (g.level === "low" || g.level === "medium" || g.level === "high") {
          counts[g.level] = g._count._all;
        }
      }

      res.json({
        page: query.page,
        pageSize: query.pageSize,
        total,
        counts,
        items: rows.map((row) => mapRiskQueueRow(row as RiskQueueRowInput)),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/export", ...admin, async (req, res, next) => {
    try {
      const query = exportQuerySchema.parse(req.query);
      const cohort = await resolveCohortLearnerIds(deps.prisma, req.auth);
      const where = buildWhere(query, cohort);
      const rows = await deps.prisma.engagementRiskScore.findMany({
        where,
        orderBy: [{ score: "desc" }, { scoredAt: "desc" }],
        take: query.limit,
        include: scoreInclude,
      });
      const items = rows.map((row) => mapRiskQueueRow(row as RiskQueueRowInput));
      const csv = riskQueueToCsv(items);
      const stamp = new Date().toISOString().slice(0, 10);
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="gran-risk-queue-${stamp}.csv"`);
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
