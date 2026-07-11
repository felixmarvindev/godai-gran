import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { CourseRepository } from "./course-repository.js";

const now = new Date("2026-07-08T12:00:00.000Z");

const avocadoCourse = {
  id: "course-1",
  verticalId: "vert-1",
  slug: "avocado-farming",
  title: "Commercial Avocado Farming",
  category: "Horticulture",
  durationWeeks: 10,
  totalLessons: 50,
  lessonsPerWeek: 5,
  passMarkPct: 70,
  minAssignments: 7,
  status: "published" as const,
  createdAt: now,
  updatedAt: now,
};

describe("CourseRepository", () => {
  it("findCourseBySlug returns mapped DTO", async () => {
    const prisma = {
      course: {
        findUnique: vi.fn().mockResolvedValue(avocadoCourse),
      },
    };
    const repo = new CourseRepository(prisma as unknown as PrismaClient);

    const result = await repo.findCourseBySlug("avocado-farming");

    expect(prisma.course.findUnique).toHaveBeenCalledWith({
      where: { slug: "avocado-farming" },
    });
    expect(result).toEqual({
      ...avocadoCourse,
      passMarkPct: 70,
    });
  });

  it("findCourseBySlug returns null when missing", async () => {
    const prisma = {
      course: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
    };
    const repo = new CourseRepository(prisma as unknown as PrismaClient);

    expect(await repo.findCourseBySlug("missing")).toBeNull();
  });

  it("listPublishedCourses returns only published courses ordered by title", async () => {
    const prisma = {
      course: {
        findMany: vi.fn().mockResolvedValue([avocadoCourse]),
      },
    };
    const repo = new CourseRepository(prisma as unknown as PrismaClient);

    const result = await repo.listPublishedCourses();

    expect(prisma.course.findMany).toHaveBeenCalledWith({
      where: { status: "published" },
      orderBy: { title: "asc" },
    });
    expect(result).toHaveLength(1);
    expect(result[0]?.slug).toBe("avocado-farming");
    expect(result[0]?.passMarkPct).toBe(70);
  });

  it("findCourseById returns mapped DTO", async () => {
    const prisma = {
      course: {
        findUnique: vi.fn().mockResolvedValue(avocadoCourse),
      },
    };
    const repo = new CourseRepository(prisma as unknown as PrismaClient);

    const result = await repo.findCourseById("course-1");

    expect(prisma.course.findUnique).toHaveBeenCalledWith({ where: { id: "course-1" } });
    expect(result?.id).toBe("course-1");
  });
});
