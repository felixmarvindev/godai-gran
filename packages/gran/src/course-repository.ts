import type { Course, PrismaClient } from "@prisma/client";
import type { CourseDto } from "./types.js";

function toCourseDto(course: Course): CourseDto {
  return {
    id: course.id,
    verticalId: course.verticalId,
    slug: course.slug,
    title: course.title,
    category: course.category,
    durationWeeks: course.durationWeeks,
    totalLessons: course.totalLessons,
    lessonsPerWeek: course.lessonsPerWeek,
    passMarkPct: Number(course.passMarkPct),
    minAssignments: course.minAssignments,
    status: course.status,
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
  };
}

export class CourseRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findCourseBySlug(slug: string): Promise<CourseDto | null> {
    const course = await this.prisma.course.findUnique({ where: { slug } });
    return course ? toCourseDto(course) : null;
  }

  async findCourseById(id: string): Promise<CourseDto | null> {
    const course = await this.prisma.course.findUnique({ where: { id } });
    return course ? toCourseDto(course) : null;
  }

  async listPublishedCourses(): Promise<CourseDto[]> {
    const courses = await this.prisma.course.findMany({
      where: { status: "published" },
      orderBy: { title: "asc" },
    });
    return courses.map(toCourseDto);
  }
}
