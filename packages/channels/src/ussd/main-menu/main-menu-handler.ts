import type { UssdFlowHandler, UssdHandlerContext, UssdHandlerResult } from "../ussd-engine.js";
import { USSD_MENU_VERSION, type UssdSessionState } from "../ussd-session-store.js";
import { truncateUssdPrompt, withInvalidPrefix } from "../registration/prompts.js";
import type { UssdActiveEnrolmentSummary } from "../enrolment/enrolment-ports.js";

const COMING_SOON = "Available soon. Dial *384# later.";

function con(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: true }, session };
}

function end(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: false }, session };
}

export function formatMainMenuPrompt(summary: UssdActiveEnrolmentSummary): string {
  const shortTitle = summary.courseTitle.replace(/^Commercial\s+/i, "");
  return truncateUssdPrompt(
    [
      `GRAN — ${shortTitle}`,
      `Week ${summary.currentWeek} | Lesson ${summary.currentLesson} of ${summary.totalLessons}`,
      "1. Read Today's Lesson",
      "2. Take This Week's Quiz",
      "3. My Progress",
      "4. Assignments",
      "5. My Certificates",
      "0. Exit",
    ].join("\n")
  );
}

export class MainMenuUssdHandler implements UssdFlowHandler {
  readonly flow = "main_menu" as const;

  handle(ctx: UssdHandlerContext): UssdHandlerResult {
    const prompt =
      typeof ctx.session.context.mainMenuPrompt === "string"
        ? ctx.session.context.mainMenuPrompt
        : formatMainMenuPrompt({
            courseTitle: String(ctx.session.context.courseTitle ?? "Learning"),
            currentWeek: Number(ctx.session.context.currentWeek ?? 1),
            currentLesson: Number(ctx.session.context.currentLesson ?? 1),
            totalLessons: Number(ctx.session.context.totalLessons ?? 50),
          });

    if (ctx.input === "") {
      return con(prompt, {
        ...ctx.session,
        screen: 1,
        context: { ...ctx.session.context, mainMenuPrompt: prompt },
      });
    }

    if (ctx.input === "0") {
      return end("Goodbye. Dial *384# anytime.", ctx.session);
    }

    if (["1", "2", "3", "4", "5"].includes(ctx.input)) {
      return con(truncateUssdPrompt(`${COMING_SOON}\n\n${prompt}`), {
        ...ctx.session,
        context: { ...ctx.session.context, mainMenuPrompt: prompt },
      });
    }

    return {
      valid: false,
      outbound: { message: withInvalidPrefix(prompt), continueSession: true },
      session: ctx.session,
    };
  }
}

export function createMainMenuSession(
  userId: string,
  summary: UssdActiveEnrolmentSummary
): UssdSessionState {
  const prompt = formatMainMenuPrompt(summary);
  return {
    flow: "main_menu",
    screen: 1,
    menuVersion: USSD_MENU_VERSION,
    userId,
    context: {
      courseTitle: summary.courseTitle,
      currentWeek: summary.currentWeek,
      currentLesson: summary.currentLesson,
      totalLessons: summary.totalLessons,
      mainMenuPrompt: prompt,
    },
    updatedAt: new Date().toISOString(),
  };
}
