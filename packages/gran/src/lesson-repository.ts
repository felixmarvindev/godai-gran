import type { Lesson, PrismaClient } from "@prisma/client";
import type { EnrolmentDto, LessonDto } from "./types.js";

function parseUssdScreens(value: unknown): string[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  if (!value.every((item) => typeof item === "string")) {
    return null;
  }
  return value;
}

function toLessonDto(lesson: Lesson): LessonDto {
  return {
    id: lesson.id,
    courseId: lesson.courseId,
    weekNumber: lesson.weekNumber,
    lessonNumber: lesson.lessonNumber,
    dayOfWeek: lesson.dayOfWeek,
    verticalId: lesson.verticalId,
    title: lesson.title,
    bodyText: lesson.bodyText,
    contentType: lesson.contentType,
    mediaUrl: lesson.mediaUrl,
    ussdScreens: parseUssdScreens(lesson.ussdScreens),
    templateLogicalId: lesson.templateLogicalId,
    status: lesson.status,
    publishedAt: lesson.publishedAt,
    version: lesson.version,
    createdAt: lesson.createdAt,
    updatedAt: lesson.updatedAt,
  };
}

export class LessonRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByLessonNumber(courseId: string, lessonNumber: number): Promise<LessonDto | null> {
    const lesson = await this.prisma.lesson.findUnique({
      where: { courseId_lessonNumber: { courseId, lessonNumber } },
    });
    return lesson ? toLessonDto(lesson) : null;
  }

  async findById(lessonId: string): Promise<LessonDto | null> {
    const lesson = await this.prisma.lesson.findUnique({ where: { id: lessonId } });
    return lesson ? toLessonDto(lesson) : null;
  }

  async findPublishedByLessonNumber(
    courseId: string,
    lessonNumber: number
  ): Promise<LessonDto | null> {
    const lesson = await this.prisma.lesson.findFirst({
      where: { courseId, lessonNumber, status: "published" },
    });
    return lesson ? toLessonDto(lesson) : null;
  }

  async findPublishedLesson(
    courseId: string,
    weekNumber: number,
    dayOfWeek: number
  ): Promise<LessonDto | null> {
    const lesson = await this.prisma.lesson.findFirst({
      where: {
        courseId,
        weekNumber,
        dayOfWeek,
        status: "published",
      },
    });
    return lesson ? toLessonDto(lesson) : null;
  }

  /**
   * Next lesson for an active enrolment cursor (`current_lesson` = lessonNumber 1–50).
   */
  async getLessonForEnrolment(
    enrolment: Pick<EnrolmentDto, "courseId" | "currentLesson">
  ): Promise<LessonDto | null> {
    return this.findPublishedByLessonNumber(enrolment.courseId, enrolment.currentLesson);
  }

  /** Admin content edit (S6-12) — does not publish. */
  async updateContent(
    lessonId: string,
    input: { title?: string; bodyText?: string }
  ): Promise<LessonDto | null> {
    const existing = await this.findById(lessonId);
    if (!existing) {
      return null;
    }
    const data: { title?: string; bodyText?: string; status?: "draft"; publishedAt?: null } = {};
    if (input.title !== undefined) {
      data.title = input.title;
    }
    if (input.bodyText !== undefined) {
      data.bodyText = input.bodyText;
      // Body change un-publishes so validation must re-run.
      if (existing.status === "published") {
        data.status = "draft";
        data.publishedAt = null;
      }
    }
    if (Object.keys(data).length === 0) {
      return existing;
    }
    const updated = await this.prisma.lesson.update({
      where: { id: lessonId },
      data,
    });
    return toLessonDto(updated);
  }

  /**
   * Publish lesson after word-count validation (S6-12 / S3-10).
   * Re-chunks USSD screens from bodyText.
   */
  async publish(
    lessonId: string,
    options: {
      allowShort?: boolean;
      chunk: (bodyText: string) => string[];
      validate: (
        bodyText: string,
        opts?: { allowShort?: boolean }
      ) => { ok: true; wordCount: number } | { ok: false; wordCount: number; reason: string };
    }
  ): Promise<
    | { ok: true; lesson: LessonDto; wordCount: number }
    | { ok: false; reason: string; wordCount: number }
  > {
    const existing = await this.findById(lessonId);
    if (!existing) {
      return { ok: false, reason: "Lesson not found", wordCount: 0 };
    }
    const validation = options.validate(existing.bodyText, { allowShort: options.allowShort });
    if (!validation.ok) {
      return { ok: false, reason: validation.reason, wordCount: validation.wordCount };
    }
    const ussdScreens = options.chunk(existing.bodyText);
    const updated = await this.prisma.lesson.update({
      where: { id: lessonId },
      data: {
        status: "published",
        publishedAt: new Date(),
        ussdScreens,
        version: existing.version + 1,
      },
    });
    return { ok: true, lesson: toLessonDto(updated), wordCount: validation.wordCount };
  }
}
