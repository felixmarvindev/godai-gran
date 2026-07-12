import type { PrismaClient, QuizAttempt } from "@prisma/client";
import type { CreateQuizAttemptInput, QuizAttemptDto } from "./types.js";

function toAttemptDto(attempt: QuizAttempt): QuizAttemptDto {
  return {
    id: attempt.id,
    userId: attempt.userId,
    quizId: attempt.quizId,
    score: attempt.score,
    passed: attempt.passed,
    attemptNumber: attempt.attemptNumber,
    channel: attempt.channel,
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
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: string }).code === "P2002"
  );
}
