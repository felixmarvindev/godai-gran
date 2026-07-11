import { describe, expect, it, vi } from "vitest";
import type { CourseRepository } from "./course-repository.js";
import {
  COURSE_FEE_LABEL,
  CourseCatalogService,
  formatCourseListLabel,
  USSD_MAX_PROMPT_CHARS,
} from "./course-catalog-service.js";
import type { CourseDto } from "./types.js";

const now = new Date("2026-07-11T12:00:00.000Z");

const avocado: CourseDto = {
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
  status: "published",
  createdAt: now,
  updatedAt: now,
};

function createCatalog(courses: CourseDto[] = [avocado]) {
  const repo = {
    listPublishedCourses: vi.fn().mockResolvedValue(courses),
    findCourseById: vi.fn().mockImplementation(async (id: string) => {
      return courses.find((c) => c.id === id) ?? null;
    }),
    findCourseBySlug: vi.fn(),
  } as unknown as CourseRepository;
  return { catalog: new CourseCatalogService(repo), repo };
}

describe("CourseCatalogService", () => {
  it("listCategories returns Horticulture from published courses", async () => {
    const { catalog } = createCatalog();
    const categories = await catalog.listCategories();

    expect(categories).toEqual([{ name: "Horticulture", courseCount: 1 }]);
  });

  it("listCoursesInCategory returns avocado with duration and Free label", async () => {
    const { catalog } = createCatalog();
    const items = await catalog.listCoursesInCategory("Horticulture");

    expect(items).toHaveLength(1);
    expect(items[0]!.course.title).toBe("Commercial Avocado Farming");
    expect(items[0]!.listLabel).toContain("10 wks");
    expect(items[0]!.listLabel).toContain(COURSE_FEE_LABEL);
  });

  it("formatCourseMenu builds prompt from DB titles not hardcoded course names", async () => {
    const { catalog } = createCatalog();
    const items = await catalog.listCoursesInCategory("horticulture");
    const prompt = catalog.formatCourseMenu(items);

    expect(prompt).toContain("Commercial Avocado Farming");
    expect(prompt).toContain("10 wks | Free");
    expect(prompt.length).toBeLessThanOrEqual(USSD_MAX_PROMPT_CHARS);
  });

  it("formatCourseDetailPrompt includes enrol CTA", () => {
    const { catalog } = createCatalog();
    const prompt = catalog.formatCourseDetailPrompt(avocado);

    expect(prompt).toContain("Commercial Avocado Farming");
    expect(prompt).toContain("10 weeks | 50 lessons | Free");
    expect(prompt).toContain("1. Enrol Now");
    expect(prompt.length).toBeLessThanOrEqual(USSD_MAX_PROMPT_CHARS);
  });

  it("getCourseDetail returns null for draft courses", async () => {
    const draft = { ...avocado, status: "draft" as const };
    const { catalog } = createCatalog([draft]);

    expect(await catalog.getCourseDetail("course-1")).toBeNull();
  });

  it("formatCourseListLabel uses duration and fee", () => {
    expect(formatCourseListLabel(avocado)).toBe("Commercial Avocado Farming — 10 wks | Free");
  });
});
