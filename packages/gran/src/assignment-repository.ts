import type { Assignment, PrismaClient } from "@prisma/client";

export const ASSIGNMENT_PROOF_STATUSES = ["none", "pending_review", "approved", "flagged"] as const;

export type AssignmentProofStatus = (typeof ASSIGNMENT_PROOF_STATUSES)[number];

export function isAssignmentProofStatus(value: string): value is AssignmentProofStatus {
  return (ASSIGNMENT_PROOF_STATUSES as readonly string[]).includes(value);
}

export type AssignmentDto = {
  id: string;
  userId: string;
  courseId: string;
  weekNumber: number;
  submitted: boolean;
  submittedAt: Date | null;
  proofStatus: AssignmentProofStatus;
  proofReviewedAt: Date | null;
  proofReviewedBy: string | null;
  proofReviewNote: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function toProofStatus(value: string): AssignmentProofStatus {
  if (
    value === "none" ||
    value === "pending_review" ||
    value === "approved" ||
    value === "flagged"
  ) {
    return value;
  }
  return "none";
}

function toDto(row: Assignment): AssignmentDto {
  return {
    id: row.id,
    userId: row.userId,
    courseId: row.courseId,
    weekNumber: row.weekNumber,
    submitted: row.submitted,
    submittedAt: row.submittedAt,
    proofStatus: toProofStatus(row.proofStatus),
    proofReviewedAt: row.proofReviewedAt,
    proofReviewedBy: row.proofReviewedBy,
    proofReviewNote: row.proofReviewNote,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class AssignmentRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<AssignmentDto | null> {
    const row = await this.prisma.assignment.findUnique({ where: { id } });
    return row ? toDto(row) : null;
  }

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
    proofStatus?: AssignmentProofStatus | AssignmentProofStatus[];
    take?: number;
  }): Promise<AssignmentDto[]> {
    const take = Math.min(Math.max(filters?.take ?? 100, 1), 500);
    const proofFilter = filters?.proofStatus;
    const rows = await this.prisma.assignment.findMany({
      where: {
        submitted: true,
        ...(filters?.courseId ? { courseId: filters.courseId } : {}),
        ...(filters?.weekNumber !== undefined ? { weekNumber: filters.weekNumber } : {}),
        ...(proofFilter
          ? {
              proofStatus: Array.isArray(proofFilter) ? { in: proofFilter } : proofFilter,
            }
          : {}),
      },
      orderBy: [{ submittedAt: "desc" }, { weekNumber: "asc" }],
      take,
    });
    return rows.map(toDto);
  }

  /**
   * Mark assignment submitted for user/course/week (create if missing). Idempotent.
   * DONE keyword path — leaves proofStatus as none unless already pending/approved.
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
          proofStatus: "none",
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

  /**
   * Ensure assignment is submitted and proofStatus set for media attach (S10-03).
   */
  async ensureSubmittedWithProof(input: {
    userId: string;
    courseId: string;
    weekNumber: number;
    proofStatus: AssignmentProofStatus;
    submittedAt?: Date;
  }): Promise<{ assignment: AssignmentDto; alreadySubmitted: boolean }> {
    const submittedAt = input.submittedAt ?? new Date();
    const existing = await this.findByUserCourseWeek(
      input.userId,
      input.courseId,
      input.weekNumber
    );

    if (existing) {
      const alreadySubmitted = existing.submitted;
      const nextProof =
        existing.proofStatus === "approved" || existing.proofStatus === "flagged"
          ? existing.proofStatus
          : input.proofStatus;
      const updated = await this.prisma.assignment.update({
        where: { id: existing.id },
        data: {
          submitted: true,
          submittedAt: existing.submittedAt ?? submittedAt,
          proofStatus: nextProof,
        },
      });
      return { assignment: toDto(updated), alreadySubmitted };
    }

    try {
      const created = await this.prisma.assignment.create({
        data: {
          userId: input.userId,
          courseId: input.courseId,
          weekNumber: input.weekNumber,
          submitted: true,
          submittedAt,
          proofStatus: input.proofStatus,
        },
      });
      return { assignment: toDto(created), alreadySubmitted: false };
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return this.ensureSubmittedWithProof(input);
      }
      throw error;
    }
  }

  async setProofReview(input: {
    assignmentId: string;
    proofStatus: AssignmentProofStatus;
    reviewedBy: string;
    note?: string;
  }): Promise<AssignmentDto> {
    const updated = await this.prisma.assignment.update({
      where: { id: input.assignmentId },
      data: {
        proofStatus: input.proofStatus,
        proofReviewedAt: new Date(),
        proofReviewedBy: input.reviewedBy,
        proofReviewNote: input.note?.trim() || null,
      },
    });
    return toDto(updated);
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
