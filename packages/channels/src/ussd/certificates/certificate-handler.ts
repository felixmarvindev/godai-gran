import type { UssdFlowHandler, UssdHandlerContext, UssdHandlerResult } from "../ussd-engine.js";
import type { UssdSessionState } from "../ussd-session-store.js";
import { withInvalidPrefix } from "../registration/prompts.js";
import { createMainMenuSession, formatMainMenuPrompt } from "../main-menu/main-menu-handler.js";
import type { UssdActiveEnrolmentSummary } from "../enrolment/enrolment-ports.js";
import type { UssdCertificateSummary } from "./certificate-ports.js";
import { formatCertificateEmptyScreen, formatCertificateScreen } from "./certificate-session.js";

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

function snapshotFromContext(
  context: UssdSessionState["context"]
): UssdCertificateSummary[] | null {
  const raw = context.certificateSnapshot;
  if (!Array.isArray(raw)) return null;
  const out: UssdCertificateSummary[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const c = item as Record<string, unknown>;
    if (
      typeof c.courseTitle !== "string" ||
      typeof c.certificateCode !== "string" ||
      typeof c.issuedAt !== "string"
    ) {
      continue;
    }
    out.push({
      courseTitle: c.courseTitle,
      certificateCode: c.certificateCode,
      issuedAt: c.issuedAt,
    });
  }
  return out;
}

function screenFromSnapshot(certs: UssdCertificateSummary[] | null): string {
  if (!certs || certs.length === 0) {
    return formatCertificateEmptyScreen();
  }
  return formatCertificateScreen(certs[0]!);
}

export class CertificatesUssdHandler implements UssdFlowHandler {
  readonly flow = "certificates" as const;

  async handle(ctx: UssdHandlerContext): Promise<UssdHandlerResult> {
    const snapshot = snapshotFromContext(ctx.session.context);
    const screen = screenFromSnapshot(snapshot);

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
