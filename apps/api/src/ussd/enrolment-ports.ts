import {
  CourseCatalogService,
  CourseRepository,
  EnrolmentRepository,
  EnrolmentService,
  USSD_MAX_PROMPT_CHARS,
  type CourseListItem,
} from "@godai/gran";
import type {
  UssdEnrolmentCatalogPort,
  UssdEnrolmentLookup,
  UssdEnrolmentServicePort,
} from "@godai/channels";
import { UssdEnrolmentError } from "@godai/channels";
import { ConflictError } from "@godai/platform-kernel";
import type { PrismaClient } from "@prisma/client";

function truncatePrompt(message: string): string {
  if (message.length <= USSD_MAX_PROMPT_CHARS) return message;
  return `${message.slice(0, USSD_MAX_PROMPT_CHARS - 1)}…`;
}

export function createUssdEnrolmentCatalogPort(prisma: PrismaClient): UssdEnrolmentCatalogPort {
  const catalog = new CourseCatalogService(new CourseRepository(prisma));

  return {
    async listCategories() {
      const categories = await catalog.listCategories();
      return categories.map((c) => ({ name: c.name }));
    },
    formatCategoryMenu(categories) {
      return catalog.formatCategoryMenu(categories.map((c) => ({ name: c.name, courseCount: 0 })));
    },
    async listCoursesInCategory(category) {
      const items = await catalog.listCoursesInCategory(category);
      return items.map((item: CourseListItem) => ({
        id: item.course.id,
        title: item.course.title,
        listLabel: item.listLabel,
      }));
    },
    formatCourseMenu(courses) {
      if (courses.length === 0) {
        return "No courses in this category.";
      }
      const lines = ["Select course:"];
      for (let i = 0; i < Math.min(courses.length, 7); i += 1) {
        lines.push(`${i + 1}. ${courses[i]!.listLabel}`);
      }
      return truncatePrompt(lines.join("\n"));
    },
    async getCourseDetail(courseId) {
      const course = await catalog.getCourseDetail(courseId);
      if (!course) return null;
      return {
        id: course.id,
        title: course.title,
        detailPrompt: catalog.formatCourseDetailPrompt(course),
      };
    },
  };
}

export function createUssdEnrolmentServicePort(prisma: PrismaClient): UssdEnrolmentServicePort {
  const service = new EnrolmentService(
    new CourseRepository(prisma),
    new EnrolmentRepository(prisma),
    async (event) => {
      if (process.env.NODE_ENV !== "production") {
        console.log(
          JSON.stringify({
            level: "info",
            message: "Enrolment created (dev hook)",
            ...event,
          })
        );
      }
    }
  );

  return {
    async enrol(userId, courseId) {
      try {
        await service.enrol(userId, courseId);
      } catch (error) {
        if (error instanceof ConflictError) {
          throw new UssdEnrolmentError("already_enrolled", error.message);
        }
        throw new UssdEnrolmentError("unavailable", "Service temporarily unavailable.");
      }
    },
  };
}

export function createUssdEnrolmentLookup(prisma: PrismaClient): UssdEnrolmentLookup {
  const enrolments = new EnrolmentRepository(prisma);
  const courses = new CourseRepository(prisma);

  return {
    async getActiveEnrolment(userId) {
      const enrolment = await enrolments.getActiveEnrolment(userId);
      if (!enrolment) return null;
      const course = await courses.findCourseById(enrolment.courseId);
      return {
        courseTitle: course?.title ?? "Learning",
        currentWeek: enrolment.currentWeek,
        currentLesson: enrolment.currentLesson,
        totalLessons: course?.totalLessons ?? 50,
      };
    },
  };
}
