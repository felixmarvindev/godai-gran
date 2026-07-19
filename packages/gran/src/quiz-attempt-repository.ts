import type { PrismaClient, QuizAttempt } from "@prisma/client";
import type { CreateQuizAttemptInput, QuizAttemptDto } from "./types.js";

function toAttemptDto(attempt: QuizAttempt): QuizAttemptDto {
  const answers = Array.isArray(attempt.answersJson) ? (attempt.answersJson as string[]) : null;
  return {
    id: attempt.id,
    userId: attempt.userId,
    quizId: attempt.quizId,
    score: attempt.score,
    passed: attempt.passed,
    attemptNumber: attempt.attemptNumber,
    channel: attempt.channel,
    answers,
    attemptedAt: attempt.attemptedAt,
  };
}

export class QuizAttemptRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async countAttempts(userId: string, quizId: string): Promise<number> {
    return this.prisma.quizAttempt.count({
      where: { userId, quizId },
    });
  }

  async findAttempts(userId: string, quizId: string): Promise<QuizAttemptDto[]> {
    const attempts = await this.prisma.quizAttempt.findMany({
      where: { userId, quizId },
      orderBy: { attemptNumber: "asc" },
    });
    return attempts.map(toAttemptDto);
  }

  async findBestAttempt(userId: string, quizId: string): Promise<QuizAttemptDto | null> {
    const attempts = await this.prisma.quizAttempt.findMany({
      where: { userId, quizId },
      orderBy: [{ score: "desc" }, { attemptNumber: "asc" }],
      take: 1,
    });
    const best = attempts[0];
    return best ? toAttemptDto(best) : null;
  }

  async createAttempt(input: CreateQuizAttemptInput): Promise<QuizAttemptDto> {
    try {
      const attempt = await this.prisma.quizAttempt.create({
        data: {
          userId: input.userId,
          quizId: input.quizId,
          score: input.score,
          passed: input.passed,
          attemptNumber: input.attemptNumber,
          channel: input.channel,
          answersJson: input.answers ? [...input.answers] : undefined,
          attemptedAt: input.attemptedAt ?? new Date(),
        },
      });
      return toAttemptDto(attempt);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        const existing = await this.prisma.quizAttempt.findUnique({
          where: {
            userId_quizId_attemptNumber: {
              userId: input.userId,
              quizId: input.quizId,
              attemptNumber: input.attemptNumber,
            },
          },
        });
        if (existing) {
          return toAttemptDto(existing);
        }
      }
      throw error;
    }
  }

  async countPassedWeeks(userId: string, courseId: string): Promise<number> {
    const passed = await this.prisma.quizAttempt.findMany({
      where: {
        userId,
        passed: true,
        quiz: { courseId },
      },
      distinct: ["quizId"],
      select: { quizId: true },
    });
    return passed.length;
  }

  /** Distinct weekly quizzes with at least one attempt (ADR-001: all 10 attempted). */
  async countAttemptedWeeks(userId: string, courseId: string): Promise<number> {
    const attempted = await this.prisma.quizAttempt.findMany({
      where: {
        userId,
        quiz: { courseId },
      },
      distinct: ["quizId"],
      select: { quizId: true },
    });
    return attempted.length;
  }

  /**
   * Learners blocked on a week quiz (2 fails, never passed) — S6-11 / TC-09.
   */
  async listBlockedLearners(filters?: { courseId?: string; weekNumber?: number }): Promise<
    Array<{
      userId: string;
      quizId: string;
      courseId: string;
      weekNumber: number;
      attemptCount: number;
    }>
  > {
    const quizzes = await this.prisma.quiz.findMany({
      where: {
        ...(filters?.courseId ? { courseId: filters.courseId } : {}),
        ...(filters?.weekNumber !== undefined ? { weekNumber: filters.weekNumber } : {}),
      },
      select: { id: true, courseId: true, weekNumber: true },
    });
    if (quizzes.length === 0) {
      return [];
    }

    const quizById = new Map(quizzes.map((q) => [q.id, q]));
    const attempts = await this.prisma.quizAttempt.findMany({
      where: { quizId: { in: quizzes.map((q) => q.id) } },
      select: { userId: true, quizId: true, passed: true },
    });

    const agg = new Map<string, { count: number; passed: boolean }>();
    for (const a of attempts) {
      const key = `${a.userId}:${a.quizId}`;
      const cur = agg.get(key) ?? { count: 0, passed: false };
      cur.count += 1;
      if (a.passed) {
        cur.passed = true;
      }
      agg.set(key, cur);
    }

    const blocked: Array<{
      userId: string;
      quizId: string;
      courseId: string;
      weekNumber: number;
      attemptCount: number;
    }> = [];

    for (const [key, stats] of agg) {
      if (stats.count < 2 || stats.passed) {
        continue;
      }
      const sep = key.indexOf(":");
      const userId = key.slice(0, sep);
      const quizId = key.slice(sep + 1);
      const quiz = quizById.get(quizId);
      if (!quiz) {
        continue;
      }
      blocked.push({
        userId,
        quizId,
        courseId: quiz.courseId,
        weekNumber: quiz.weekNumber,
        attemptCount: stats.count,
      });
    }

    blocked.sort((a, b) => a.weekNumber - b.weekNumber || a.userId.localeCompare(b.userId));
    return blocked;
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: string }).code === "P2002"
  );
}
