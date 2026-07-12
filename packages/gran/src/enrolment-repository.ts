import type { Enrolment, PrismaClient } from "@prisma/client";
import { ConflictError } from "@godai/platform-kernel";
import type { CreateEnrolmentInput, EnrolmentDto } from "./types.js";

function toEnrolmentDto(enrolment: Enrolment): EnrolmentDto {
  return {
    id: enrolment.id,
    userId: enrolment.userId,
    courseId: enrolment.courseId,
    currentWeek: enrolment.currentWeek,
    currentLesson: enrolment.currentLesson,
    status: enrolment.status,
    createdAt: enrolment.createdAt,
    updatedAt: enrolment.updatedAt,
  };
}

export class EnrolmentRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getActiveEnrolment(userId: string): Promise<EnrolmentDto | null> {
    const enrolment = await this.prisma.enrolment.findFirst({
      where: { userId, status: "active" },
      orderBy: { createdAt: "desc" },
    });
    return enrolment ? toEnrolmentDto(enrolment) : null;
  }

  async findById(enrolmentId: string): Promise<EnrolmentDto | null> {
    const enrolment = await this.prisma.enrolment.findUnique({
      where: { id: enrolmentId },
    });
    return enrolment ? toEnrolmentDto(enrolment) : null;
  }

  async getPausedEnrolment(userId: string): Promise<EnrolmentDto | null> {
    const enrolment = await this.prisma.enrolment.findFirst({
      where: { userId, status: "paused" },
      orderBy: { updatedAt: "desc" },
    });
    return enrolment ? toEnrolmentDto(enrolment) : null;
  }

  async setStatus(enrolmentId: string, status: "active" | "paused" | "completed"): Promise<void> {
    await this.prisma.enrolment.update({
      where: { id: enrolmentId },
      data: { status },
    });
  }

  async updateProgress(
    enrolmentId: string,
    progress: {
      currentLesson: number;
      currentWeek: number;
      status?: "active" | "paused" | "completed";
    }
  ): Promise<EnrolmentDto> {
    const enrolment = await this.prisma.enrolment.update({
      where: { id: enrolmentId },
      data: {
        currentLesson: progress.currentLesson,
        currentWeek: progress.currentWeek,
        ...(progress.status !== undefined ? { status: progress.status } : {}),
      },
    });
    return toEnrolmentDto(enrolment);
  }

  async createEnrolment(input: CreateEnrolmentInput): Promise<EnrolmentDto> {
    try {
      const enrolment = await this.prisma.enrolment.create({
        data: {
          userId: input.userId,
          courseId: input.courseId,
          currentWeek: input.currentWeek ?? 1,
          currentLesson: input.currentLesson ?? 1,
          status: input.status ?? "active",
        },
      });
      return toEnrolmentDto(enrolment);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictError("User is already enrolled in this course");
      }
      throw error;
    }
  }

  /** Distinct user IDs with at least one active enrolment (daily lesson fan-out). */
  async listActiveEnrolmentUserIds(): Promise<string[]> {
    const rows = await this.prisma.enrolment.findMany({
      where: { status: "active" },
      select: { userId: true },
      distinct: ["userId"],
    });
    return rows.map((r) => r.userId);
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
