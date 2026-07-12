import type { UssdFlowHandler, UssdHandlerContext, UssdHandlerResult } from "../ussd-engine.js";
import { USSD_MENU_VERSION, type UssdSessionState } from "../ussd-session-store.js";
import { truncateUssdPrompt, withInvalidPrefix } from "../registration/prompts.js";
import type {
  UssdActiveEnrolmentSummary,
  UssdEnrolmentLookup,
} from "../enrolment/enrolment-ports.js";
import { createMainMenuSession, formatMainMenuPrompt } from "../main-menu/main-menu-handler.js";

function con(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: true }, session };
}

function end(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: false }, session };
}

export function formatPausedPrompt(firstName: string): string {
  return truncateUssdPrompt(
    [`Welcome back, ${firstName}. Lessons paused.`, "1. Resume lessons", "0. Exit"].join("\n")
  );
}

export class PausedUssdHandler implements UssdFlowHandler {
  readonly flow = "paused" as const;

  constructor(private readonly enrolments: UssdEnrolmentLookup) {}

  async handle(ctx: UssdHandlerContext): Promise<UssdHandlerResult> {
    const firstName =
      typeof ctx.session.context.firstName === "string" ? ctx.session.context.firstName : "there";
    const prompt =
      typeof ctx.session.context.pausedPrompt === "string"
        ? ctx.session.context.pausedPrompt
        : formatPausedPrompt(firstName);

    if (ctx.input === "") {
      return con(prompt, {
        ...ctx.session,
        screen: 1,
        context: { ...ctx.session.context, pausedPrompt: prompt, firstName },
      });
    }

    if (ctx.input === "0") {
      return end("Goodbye. Dial *384# anytime.", ctx.session);
    }

    if (ctx.input === "1") {
      if (!ctx.session.userId) {
        return end("Service temporarily unavailable. Try again.", ctx.session);
      }
      const summary = await this.enrolments.resumePausedEnrolment(ctx.session.userId);
      if (!summary) {
        return end("Could not resume. Dial *384# to enrol.", ctx.session);
      }
      const menuSession = createMainMenuSession(ctx.session.userId, summary, firstName);
      return con(formatMainMenuPrompt(summary, firstName), menuSession);
    }

    return {
      valid: false,
      outbound: { message: withInvalidPrefix(prompt), continueSession: true },
      session: ctx.session,
    };
  }
}

export function createPausedSession(
  userId: string,
  _summary: UssdActiveEnrolmentSummary,
  firstName: string
): UssdSessionState {
  const prompt = formatPausedPrompt(firstName);
  return {
    flow: "paused",
    screen: 1,
    menuVersion: USSD_MENU_VERSION,
    userId,
    context: { firstName, pausedPrompt: prompt },
    updatedAt: new Date().toISOString(),
  };
}
