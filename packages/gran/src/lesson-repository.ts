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
}
