import type { PrismaClient } from "@prisma/client";
import type { EngagementRiskLevel } from "./engagement-risk.js";

export type EngagementRiskScoreDto = {
  id: string;
  enrolmentId: string;
  userId: string;
  level: EngagementRiskLevel;
  score: number;
  factorsJson: unknown;
  signalsJson: unknown;
  scoredAt: Date;
};

export class EngagementRiskRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async upsertScore(input: {
    enrolmentId: string;
    userId: string;
    level: EngagementRiskLevel;
    score: number;
    factorsJson: unknown;
    signalsJson: unknown;
    scoredAt: Date;
  }): Promise<EngagementRiskScoreDto> {
    const row = await this.prisma.engagementRiskScore.upsert({
      where: { enrolmentId: input.enrolmentId },
      create: {
        enrolmentId: input.enrolmentId,
        userId: input.userId,
        level: input.level,
        score: input.score,
        factorsJson: input.factorsJson as object,
        signalsJson: input.signalsJson as object,
        scoredAt: input.scoredAt,
      },
      update: {
        userId: input.userId,
        level: input.level,
        score: input.score,
        factorsJson: input.factorsJson as object,
        signalsJson: input.signalsJson as object,
        scoredAt: input.scoredAt,
      },
    });
    return {
      id: row.id,
      enrolmentId: row.enrolmentId,
      userId: row.userId,
      level: row.level as EngagementRiskLevel,
      score: row.score,
      factorsJson: row.factorsJson,
      signalsJson: row.signalsJson,
      scoredAt: row.scoredAt,
    };
  }
}
