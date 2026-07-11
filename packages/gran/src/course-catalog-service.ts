import type { CourseDto } from "./types.js";
import type { CourseRepository } from "./course-repository.js";

/** Preferred order for MVP learning categories (from ussd-flows.md). */
export const MVP_CATEGORY_ORDER = [
  "Horticulture",
  "Dairy",
  "Business Skills",
  "Crop Production",
] as const;

export const USSD_MAX_PROMPT_CHARS = 182;

/** Phase 1 pilot courses are free. */
export const COURSE_FEE_LABEL = "Free";

export type CatalogCategory = {
  name: string;
  courseCount: number;
};

export type CourseListItem = {
  course: CourseDto;
  /** e.g. "Commercial Avocado Farming — 10 wks | Free" */
  listLabel: string;
};

export class CourseCatalogService {
  constructor(private readonly courses: CourseRepository) {}

  async listCategories(): Promise<CatalogCategory[]> {
    const published = await this.courses.listPublishedCourses();
    const counts = new Map<string, number>();

    for (const course of published) {
      const name = course.category?.trim();
      if (!name) continue;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }

    return [...counts.entries()]
      .map(([name, courseCount]) => ({ name, courseCount }))
      .sort((a, b) => compareCategories(a.name, b.name));
  }

  async listCoursesInCategory(category: string): Promise<CourseListItem[]> {
    const published = await this.courses.listPublishedCourses();
    const normalized = category.trim().toLowerCase();

    return published
      .filter((course) => course.category?.trim().toLowerCase() === normalized)
      .map((course) => ({
        course,
        listLabel: formatCourseListLabel(course),
      }));
  }

  async getCourseDetail(courseId: string): Promise<CourseDto | null> {
    const course = await this.courses.findCourseById(courseId);
    if (!course || course.status !== "published") {
      return null;
    }
    return course;
  }

  /** Category picker: numbered list from DB categories. */
  formatCategoryMenu(categories: CatalogCategory[]): string {
    if (categories.length === 0) {
      return "No courses available yet. Dial again later.";
    }
    const lines = ["Select category:"];
    for (let i = 0; i < Math.min(categories.length, 7); i += 1) {
      const cat = categories[i]!;
      lines.push(`${i + 1}. ${cat.name}`);
    }
    return truncatePrompt(lines.join("\n"));
  }

  /** Course list within a category. */
  formatCourseMenu(items: CourseListItem[]): string {
    if (items.length === 0) {
      return "No courses in this category.";
    }
    const lines = ["Select course:"];
    for (let i = 0; i < Math.min(items.length, 7); i += 1) {
      lines.push(`${i + 1}. ${items[i]!.listLabel}`);
    }
    return truncatePrompt(lines.join("\n"));
  }

  /** Course detail + enrol CTA. */
  formatCourseDetailPrompt(course: CourseDto): string {
    const lines = [
      course.title,
      `${course.durationWeeks} weeks | ${course.totalLessons} lessons | ${COURSE_FEE_LABEL}`,
      "1. Enrol Now",
      "0. Back",
    ];
    return truncatePrompt(lines.join("\n"));
  }
}

export function formatCourseListLabel(course: CourseDto): string {
  return `${course.title} — ${course.durationWeeks} wks | ${COURSE_FEE_LABEL}`;
}

function compareCategories(a: string, b: string): number {
  const ai = MVP_CATEGORY_ORDER.findIndex((c) => c.toLowerCase() === a.toLowerCase());
  const bi = MVP_CATEGORY_ORDER.findIndex((c) => c.toLowerCase() === b.toLowerCase());
  const aRank = ai === -1 ? MVP_CATEGORY_ORDER.length : ai;
  const bRank = bi === -1 ? MVP_CATEGORY_ORDER.length : bi;
  if (aRank !== bRank) return aRank - bRank;
  return a.localeCompare(b);
}

function truncatePrompt(message: string): string {
  if (message.length <= USSD_MAX_PROMPT_CHARS) {
    return message;
  }
  return `${message.slice(0, USSD_MAX_PROMPT_CHARS - 1)}…`;
}
