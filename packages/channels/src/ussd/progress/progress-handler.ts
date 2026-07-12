import type { UssdFlowHandler, UssdHandlerContext, UssdHandlerResult } from "../ussd-engine.js";
import type { UssdSessionState } from "../ussd-session-store.js";
import { withInvalidPrefix } from "../registration/prompts.js";
import { createMainMenuSession, formatMainMenuPrompt } from "../main-menu/main-menu-handler.js";
import type { UssdActiveEnrolmentSummary } from "../enrolment/enrolment-ports.js";
import type { UssdProgressSummary } from "./progress-ports.js";
import { formatProgressScreen } from "./progress-session.js";

function con(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: true }, session };
}

function summaryFromContext(context: UssdSessionState["context"]): UssdActiveEnrolmentSummary {
  return {
    courseTitle: String(context.courseTitle ?? "Learning"),
    currentWeek: Number(context.currentWeek ?? 1),
    currentLesson: Number(context.currentLesson ?? 1),
    totalLessons: Number(context.totalLessons ?? 50),
  };
}

function snapshotFromContext(context: UssdSessionState["context"]): UssdProgressSummary | null {
  const raw = context.progressSnapshot;
  if (typeof raw !== "object" || raw === null) return null;
  const p = raw as Record<string, unknown>;
  if (typeof p.courseTitle !== "string") return null;
  return {
    courseTitle: p.courseTitle,
    currentWeek: Number(p.currentWeek ?? 1),
    currentLesson: Number(p.currentLesson ?? 1),
    totalLessons: Number(p.totalLessons ?? 50),
    lessonsDelivered: Number(p.lessonsDelivered ?? 0),
    lessonsConfirmed: Number(p.lessonsConfirmed ?? 0),
    quizzesPassed: Number(p.quizzesPassed ?? 0),
    quizzesAttempted: Number(p.quizzesAttempted ?? 0),
    assignmentsSubmitted: Number(p.assignmentsSubmitted ?? 0),
    avgBestScorePct: typeof p.avgBestScorePct === "number" ? p.avgBestScorePct : null,
  };
}

export class ProgressUssdHandler implements UssdFlowHandler {
  readonly flow = "progress" as const;

  async handle(ctx: UssdHandlerContext): Promise<UssdHandlerResult> {
    const snapshot = snapshotFromContext(ctx.session.context);
    const screen = snapshot ? formatProgressScreen(snapshot) : "Progress unavailable.\n0. Menu";

    if (ctx.input === "" || ctx.input === "1") {
      return con(screen, ctx.session);
    }
    if (ctx.input === "0") {
      return this.returnToMainMenu(ctx);
    }
    return {
      valid: false,
      outbound: { message: withInvalidPrefix(screen), continueSession: true },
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
