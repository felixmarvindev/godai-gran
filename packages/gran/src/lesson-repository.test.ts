import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { LessonRepository } from "./lesson-repository.js";

const now = new Date("2026-07-12T12:00:00.000Z");

const lessonRow = {
  id: "lesson-1",
  courseId: "course-1",
  weekNumber: 1,
  lessonNumber: 1,
  dayOfWeek: 1,
  verticalId: "vert-1",
  title: "Intro to Avocado",
  bodyText: "Plant healthy seedlings in well-drained soils.",
  contentType: "text" as const,
  mediaUrl: null,
  ussdScreens: ["Screen one", "Screen two"],
  templateLogicalId: "gran_lesson_delivery_v1",
  status: "published" as const,
  publishedAt: now,
  version: 1,
  createdAt: now,
  updatedAt: now,
};

describe("LessonRepository", () => {
  it("findByLessonNumber uses courseId_lessonNumber unique", async () => {
    const prisma = {
      lesson: {
        findUnique: vi.fn().mockResolvedValue(lessonRow),
      },
    };
    const repo = new LessonRepository(prisma as unknown as PrismaClient);

    const result = await repo.findByLessonNumber("course-1", 1);

    expect(prisma.lesson.findUnique).toHaveBeenCalledWith({
      where: { courseId_lessonNumber: { courseId: "course-1", lessonNumber: 1 } },
    });
    expect(result?.title).toBe("Intro to Avocado");
    expect(result?.ussdScreens).toEqual(["Screen one", "Screen two"]);
  });

  it("findPublishedByLessonNumber filters status published", async () => {
    const prisma = {
      lesson: {
        findFirst: vi.fn().mockResolvedValue(lessonRow),
      },
    };
    const repo = new LessonRepository(prisma as unknown as PrismaClient);

    await repo.findPublishedByLessonNumber("course-1", 1);

    expect(prisma.lesson.findFirst).toHaveBeenCalledWith({
      where: { courseId: "course-1", lessonNumber: 1, status: "published" },
    });
  });

  it("findPublishedLesson looks up week + dayOfWeek", async () => {
    const prisma = {
      lesson: {
        findFirst: vi.fn().mockResolvedValue(lessonRow),
      },
    };
    const repo = new LessonRepository(prisma as unknown as PrismaClient);

    const result = await repo.findPublishedLesson("course-1", 1, 1);

    expect(prisma.lesson.findFirst).toHaveBeenCalledWith({
      where: {
        courseId: "course-1",
        weekNumber: 1,
        dayOfWeek: 1,
        status: "published",
      },
    });
    expect(result?.lessonNumber).toBe(1);
  });

  it("getLessonForEnrolment uses enrolment currentLesson cursor", async () => {
    const prisma = {
      lesson: {
        findFirst: vi.fn().mockResolvedValue(lessonRow),
      },
    };
    const repo = new LessonRepository(prisma as unknown as PrismaClient);

    const result = await repo.getLessonForEnrolment({
      courseId: "course-1",
      currentLesson: 1,
    });

    expect(result?.id).toBe("lesson-1");
    expect(prisma.lesson.findFirst).toHaveBeenCalledWith({
      where: { courseId: "course-1", lessonNumber: 1, status: "published" },
    });
  });

  it("returns null when published lesson missing", async () => {
    const prisma = {
      lesson: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };
    const repo = new LessonRepository(prisma as unknown as PrismaClient);

    expect(await repo.findPublishedLesson("course-1", 9, 5)).toBeNull();
  });

  it("treats non-string ussdScreens as null", async () => {
    const prisma = {
      lesson: {
        findUnique: vi.fn().mockResolvedValue({ ...lessonRow, ussdScreens: { bad: true } }),
      },
    };
    const repo = new LessonRepository(prisma as unknown as PrismaClient);

    const result = await repo.findByLessonNumber("course-1", 1);
    expect(result?.ussdScreens).toBeNull();
  });
});
