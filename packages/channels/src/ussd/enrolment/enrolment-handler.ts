import type { UssdFlowHandler, UssdHandlerContext, UssdHandlerResult } from "../ussd-engine.js";
import { USSD_MENU_VERSION, type UssdSessionState } from "../ussd-session-store.js";
import { withInvalidPrefix } from "../registration/prompts.js";
import type {
  UssdCatalogCourse,
  UssdEnrolmentCatalogPort,
  UssdEnrolmentServicePort,
} from "./enrolment-ports.js";
import { UssdEnrolmentError } from "./enrolment-ports.js";
import {
  ALREADY_ENROLLED_MESSAGE,
  enrolmentSuccessMessage,
  NO_COURSES_MESSAGE,
} from "./enrolment-prompts.js";

function con(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: true }, session };
}

function end(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: false }, session };
}

function invalid(prompt: string, session: UssdSessionState): UssdHandlerResult {
  return {
    valid: false,
    outbound: { message: withInvalidPrefix(prompt), continueSession: true },
    session,
  };
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function getString(context: UssdSessionState["context"], key: string): string | null {
  const value = context[key];
  return typeof value === "string" ? value : null;
}

export class EnrolmentUssdHandler implements UssdFlowHandler {
  readonly flow = "enrolment" as const;

  constructor(
    private readonly catalog: UssdEnrolmentCatalogPort,
    private readonly enrolment: UssdEnrolmentServicePort
  ) {}

  async handle(ctx: UssdHandlerContext): Promise<UssdHandlerResult> {
    switch (ctx.session.screen) {
      case 1:
        return this.handleCategories(ctx);
      case 2:
        return this.handleCourses(ctx);
      case 3:
        return this.handleDetail(ctx);
      default:
        return end(enrolmentSuccessMessage("your course"), ctx.session);
    }
  }

  private async handleCategories(ctx: UssdHandlerContext): Promise<UssdHandlerResult> {
    const categories = await this.catalog.listCategories();
    if (categories.length === 0) {
      return end(NO_COURSES_MESSAGE, ctx.session);
    }

    const prompt = this.catalog.formatCategoryMenu(categories);
    const names = categories.map((c) => c.name);

    if (ctx.input === "") {
      const firstName = getString(ctx.session.context, "firstName");
      const welcome = firstName ? `Welcome back, ${firstName}.\n` : "";
      return con(`${welcome}${prompt}`, {
        ...ctx.session,
        context: { ...ctx.session.context, categoryNames: names },
      });
    }

    const index = Number.parseInt(ctx.input, 10);
    if (!Number.isInteger(index) || index < 1 || index > names.length || index > 7) {
      return invalid(prompt, {
        ...ctx.session,
        context: { ...ctx.session.context, categoryNames: names },
      });
    }

    const category = names[index - 1]!;
    const courses = await this.catalog.listCoursesInCategory(category);
    if (courses.length === 0) {
      return invalid(prompt, {
        ...ctx.session,
        context: { ...ctx.session.context, categoryNames: names },
      });
    }

    const coursePrompt = this.catalog.formatCourseMenu(courses);
    return con(coursePrompt, {
      ...ctx.session,
      screen: 2,
      context: {
        ...ctx.session.context,
        categoryNames: names,
        selectedCategory: category,
        courseIds: courses.map((c) => c.id),
      },
    });
  }

  private async handleCourses(ctx: UssdHandlerContext): Promise<UssdHandlerResult> {
    const category = getString(ctx.session.context, "selectedCategory");
    let courseIds = asStringArray(ctx.session.context.courseIds);
    let courses: UssdCatalogCourse[] = [];

    if (category) {
      courses = await this.catalog.listCoursesInCategory(category);
      courseIds = courses.map((c) => c.id);
    }

    const prompt =
      courses.length > 0
        ? this.catalog.formatCourseMenu(courses)
        : "Select course:\n1. (unavailable)";

    if (ctx.input === "") {
      return con(prompt, {
        ...ctx.session,
        context: { ...ctx.session.context, courseIds },
      });
    }

    const index = Number.parseInt(ctx.input, 10);
    if (!Number.isInteger(index) || index < 1 || index > courseIds.length || index > 7) {
      return invalid(prompt, {
        ...ctx.session,
        context: { ...ctx.session.context, courseIds },
      });
    }

    const courseId = courseIds[index - 1]!;
    const detail = await this.catalog.getCourseDetail(courseId);
    if (!detail) {
      return invalid(prompt, {
        ...ctx.session,
        context: { ...ctx.session.context, courseIds },
      });
    }

    return con(detail.detailPrompt, {
      ...ctx.session,
      screen: 3,
      context: {
        ...ctx.session.context,
        courseIds,
        selectedCourseId: courseId,
        selectedCourseTitle: detail.title,
      },
    });
  }

  private async handleDetail(ctx: UssdHandlerContext): Promise<UssdHandlerResult> {
    const courseId = getString(ctx.session.context, "selectedCourseId");
    const courseTitle = getString(ctx.session.context, "selectedCourseTitle") ?? "course";
    const detail = courseId ? await this.catalog.getCourseDetail(courseId) : null;
    const prompt = detail?.detailPrompt ?? "1. Enrol Now\n0. Back";

    if (ctx.input === "") {
      return con(prompt, ctx.session);
    }

    if (ctx.input === "0") {
      const category = getString(ctx.session.context, "selectedCategory");
      if (!category) {
        return this.handleCategories({ ...ctx, input: "" });
      }
      const courses = await this.catalog.listCoursesInCategory(category);
      return con(this.catalog.formatCourseMenu(courses), {
        ...ctx.session,
        screen: 2,
        context: {
          ...ctx.session.context,
          courseIds: courses.map((c) => c.id),
        },
      });
    }

    if (ctx.input !== "1" || !courseId || !ctx.session.userId) {
      return invalid(prompt, ctx.session);
    }

    try {
      await this.enrolment.enrol(ctx.session.userId, courseId);
    } catch (error) {
      if (error instanceof UssdEnrolmentError && error.code === "already_enrolled") {
        return end(ALREADY_ENROLLED_MESSAGE, ctx.session);
      }
      return end("Service temporarily unavailable. Try again.", ctx.session);
    }

    return end(enrolmentSuccessMessage(courseTitle), {
      ...ctx.session,
      screen: 4,
    });
  }
}

export function createInitialEnrolmentSession(
  userId: string,
  firstName?: string
): UssdSessionState {
  return {
    flow: "enrolment",
    screen: 1,
    menuVersion: USSD_MENU_VERSION,
    userId,
    context: firstName ? { firstName } : {},
    updatedAt: new Date().toISOString(),
  };
}
