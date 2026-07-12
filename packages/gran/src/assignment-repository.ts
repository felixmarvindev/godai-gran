import type { Assignment, PrismaClient } from "@prisma/client";

export type AssignmentDto = {
  id: string;
  userId: string;
  courseId: string;
  weekNumber: number;
  submitted: boolean;
  submittedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

function toDto(row: Assignment): AssignmentDto {
  return {
    id: row.id,
    userId: row.userId,
    courseId: row.courseId,
    weekNumber: row.weekNumber,
    submitted: row.submitted,
    submittedAt: row.submittedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class AssignmentRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByUserCourseWeek(
    userId: string,
    courseId: string,
    weekNumber: number
  ): Promise<AssignmentDto | null> {
    const row = await this.prisma.assignment.findUnique({
      where: {
        userId_courseId_weekNumber: { userId, courseId, weekNumber },
      },
    });
    return row ? toDto(row) : null;
  }

  async countSubmitted(userId: string, courseId: string): Promise<number> {
    return this.prisma.assignment.count({
      where: { userId, courseId, submitted: true },
    });
  }

  /** List submitted DONE assignments (S6-10 admin). Newest first. */
  async listSubmitted(filters?: {
    courseId?: string;
    weekNumber?: number;
    take?: number;
  }): Promise<AssignmentDto[]> {
    const take = Math.min(Math.max(filters?.take ?? 100, 1), 500);
    const rows = await this.prisma.assignment.findMany({
      where: {
        submitted: true,
        ...(filters?.courseId ? { courseId: filters.courseId } : {}),
        ...(filters?.weekNumber !== undefined ? { weekNumber: filters.weekNumber } : {}),
      },
      orderBy: [{ submittedAt: "desc" }, { weekNumber: "asc" }],
      take,
    });
    return rows.map(toDto);
  }

  /**
   * Mark assignment submitted for user/course/week (create if missing). Idempotent.
   */
  async markSubmitted(
    userId: string,
    courseId: string,
    weekNumber: number,
    submittedAt: Date = new Date()
  ): Promise<{ assignment: AssignmentDto; alreadySubmitted: boolean }> {
    const existing = await this.findByUserCourseWeek(userId, courseId, weekNumber);
    if (existing?.submitted) {
      return { assignment: existing, alreadySubmitted: true };
    }

    if (existing) {
      const updated = await this.prisma.assignment.update({
        where: { id: existing.id },
        data: { submitted: true, submittedAt },
      });
      return { assignment: toDto(updated), alreadySubmitted: false };
    }

    try {
      const created = await this.prisma.assignment.create({
        data: {
          userId,
          courseId,
          weekNumber,
          submitted: true,
          submittedAt,
        },
      });
      return { assignment: toDto(created), alreadySubmitted: false };
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        const again = await this.findByUserCourseWeek(userId, courseId, weekNumber);
        if (again) {
          if (again.submitted) {
            return { assignment: again, alreadySubmitted: true };
          }
          const updated = await this.prisma.assignment.update({
            where: { id: again.id },
            data: { submitted: true, submittedAt },
          });
          return { assignment: toDto(updated), alreadySubmitted: false };
        }
      }
      throw error;
    }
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
