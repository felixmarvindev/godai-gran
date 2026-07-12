import type { UssdFlowHandler, UssdHandlerContext, UssdHandlerResult } from "../ussd-engine.js";
import type { UssdSessionState } from "../ussd-session-store.js";
import { truncateUssdPrompt, withInvalidPrefix } from "../registration/prompts.js";
import { createMainMenuSession, formatMainMenuPrompt } from "../main-menu/main-menu-handler.js";
import type { UssdActiveEnrolmentSummary } from "../enrolment/enrolment-ports.js";
import type { UssdLessonPort } from "./lesson-ports.js";
import { formatLessonPage } from "./lesson-session.js";

function con(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: true }, session };
}

function end(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: false }, session };
}

function parseScreens(context: UssdSessionState["context"]): string[] {
  const raw = context.lessonScreens;
  if (!Array.isArray(raw) || !raw.every((s) => typeof s === "string")) {
    return [];
  }
  return raw as string[];
}

function summaryFromContext(context: UssdSessionState["context"]): UssdActiveEnrolmentSummary {
  return {
    courseTitle: String(context.courseTitle ?? "Learning"),
    currentWeek: Number(context.currentWeek ?? 1),
    currentLesson: Number(context.currentLesson ?? 1),
    totalLessons: Number(context.totalLessons ?? 50),
  };
}

export class LessonUssdHandler implements UssdFlowHandler {
  readonly flow = "lesson" as const;

  constructor(private readonly lessons: UssdLessonPort) {}

  async handle(ctx: UssdHandlerContext): Promise<UssdHandlerResult> {
    const screens = parseScreens(ctx.session.context);
    if (screens.length === 0) {
      return end("No lesson available. Dial *384#.", ctx.session);
    }

    const pageIndex = Math.min(
      Math.max(0, Number(ctx.session.context.lessonPageIndex ?? 0)),
      screens.length - 1
    );
    const title =
      typeof ctx.session.context.lessonTitle === "string"
        ? ctx.session.context.lessonTitle
        : undefined;
    const alreadyConfirmed = ctx.session.context.lessonAlreadyConfirmed === true;
    const page = formatLessonPage({ screens, pageIndex, title, alreadyConfirmed });

    if (ctx.input === "") {
      return con(page, {
        ...ctx.session,
        screen: pageIndex + 1,
        context: { ...ctx.session.context, lessonPageIndex: pageIndex },
      });
    }

    if (ctx.input === "0") {
      return this.returnToMainMenu(ctx);
    }

    if (ctx.input === "2") {
      const restarted = formatLessonPage({
        screens,
        pageIndex: 0,
        title,
        alreadyConfirmed,
      });
      return con(restarted, {
        ...ctx.session,
        screen: 1,
        context: { ...ctx.session.context, lessonPageIndex: 0 },
      });
    }

    if (ctx.input === "1") {
      const isLast = pageIndex >= screens.length - 1;
      if (!isLast) {
        const nextIndex = pageIndex + 1;
        const nextPage = formatLessonPage({
          screens,
          pageIndex: nextIndex,
          title,
          alreadyConfirmed,
        });
        return con(nextPage, {
          ...ctx.session,
          screen: nextIndex + 1,
          context: { ...ctx.session.context, lessonPageIndex: nextIndex },
        });
      }

      if (!alreadyConfirmed && ctx.session.userId) {
        await this.lessons.confirmRead(ctx.session.userId);
      }
      const menu = this.returnToMainMenu(ctx);
      const confirmedMsg = truncateUssdPrompt(`Lesson confirmed.\n\n${menu.outbound.message}`);
      return con(confirmedMsg, menu.session);
    }

    return {
      valid: false,
      outbound: { message: withInvalidPrefix(page), continueSession: true },
      session: ctx.session,
    };
  }

  private returnToMainMenu(ctx: UssdHandlerContext): UssdHandlerResult {
    const userId = ctx.session.userId ?? "unknown";
    const firstName =
      typeof ctx.session.context.firstName === "string" ? ctx.session.context.firstName : undefined;
    const summary = summaryFromContext(ctx.session.context);
    const menuSession = createMainMenuSession(userId, summary, firstName);
    return con(formatMainMenuPrompt(summary, firstName), menuSession);
  }
}
