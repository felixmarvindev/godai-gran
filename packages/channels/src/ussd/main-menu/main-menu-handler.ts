import type { UssdFlowHandler, UssdHandlerContext, UssdHandlerResult } from "../ussd-engine.js";
import { USSD_MENU_VERSION, type UssdSessionState } from "../ussd-session-store.js";
import { truncateUssdPrompt, withInvalidPrefix } from "../registration/prompts.js";
import type { UssdActiveEnrolmentSummary } from "../enrolment/enrolment-ports.js";
import type { UssdLessonPort } from "../lesson/lesson-ports.js";
import {
  createLessonSession,
  formatLessonPage,
  lessonWeekDayLabel,
} from "../lesson/lesson-session.js";
import type { UssdQuizPort } from "../quiz/quiz-ports.js";
import { createQuizSession, formatQuizIntro, formatQuizLocked } from "../quiz/quiz-session.js";
import type { UssdProgressPort } from "../progress/progress-ports.js";
import { createProgressSession, formatProgressScreen } from "../progress/progress-session.js";
import type { UssdCertificatePort } from "../certificates/certificate-ports.js";
import {
  createCertificateSession,
  formatCertificateEmptyScreen,
  formatCertificateScreen,
} from "../certificates/certificate-session.js";

const COMING_SOON = "Available soon. Dial *384# later.";
const NO_LESSON = "No lesson available yet. Check back after 8:00 AM.";
const NO_PROGRESS = "No enrolment found. Dial *384# to enrol.";

function con(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: true }, session };
}

function end(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: false }, session };
}

export function formatMainMenuPrompt(
  summary: UssdActiveEnrolmentSummary,
  firstName?: string
): string {
  const shortTitle = summary.courseTitle.replace(/^Commercial\s+/i, "");
  const lines: string[] = [];
  if (firstName) {
    lines.push(`Welcome back, ${firstName}.`);
  }
  lines.push(
    `GRAN — ${shortTitle}`,
    `Week ${summary.currentWeek} | Lesson ${summary.currentLesson} of ${summary.totalLessons}`,
    "1. Read Today's Lesson",
    "2. Take This Week's Quiz",
    "3. My Progress",
    "4. Assignments",
    "5. My Certificates",
    "0. Exit"
  );
  return truncateUssdPrompt(lines.join("\n"));
}

export class MainMenuUssdHandler implements UssdFlowHandler {
  readonly flow = "main_menu" as const;

  constructor(
    private readonly lessons?: UssdLessonPort,
    private readonly quizzes?: UssdQuizPort,
    private readonly progress?: UssdProgressPort,
    private readonly certificates?: UssdCertificatePort
  ) {}

  async handle(ctx: UssdHandlerContext): Promise<UssdHandlerResult> {
    const firstName =
      typeof ctx.session.context.firstName === "string" ? ctx.session.context.firstName : undefined;
    const prompt =
      typeof ctx.session.context.mainMenuPrompt === "string"
        ? ctx.session.context.mainMenuPrompt
        : formatMainMenuPrompt(
            {
              courseTitle: String(ctx.session.context.courseTitle ?? "Learning"),
              currentWeek: Number(ctx.session.context.currentWeek ?? 1),
              currentLesson: Number(ctx.session.context.currentLesson ?? 1),
              totalLessons: Number(ctx.session.context.totalLessons ?? 50),
            },
            firstName
          );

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

    if (ctx.input === "1") {
      if (!this.lessons || !ctx.session.userId) {
        return con(truncateUssdPrompt(`${COMING_SOON}\n\n${prompt}`), {
          ...ctx.session,
          context: { ...ctx.session.context, mainMenuPrompt: prompt },
        });
      }
      const lesson = await this.lessons.getTodaysLesson(ctx.session.userId);
      if (!lesson || lesson.screens.length === 0) {
        return con(truncateUssdPrompt(`${NO_LESSON}\n\n${prompt}`), {
          ...ctx.session,
          context: { ...ctx.session.context, mainMenuPrompt: prompt },
        });
      }
      const lessonSession = createLessonSession(ctx.session.userId, lesson, {
        ...ctx.session.context,
        mainMenuPrompt: prompt,
      });
      const page = formatLessonPage({
        screens: lesson.screens,
        pageIndex: 0,
        title: lessonWeekDayLabel(lesson.weekNumber, lesson.dayOfWeek),
        alreadyConfirmed: lesson.alreadyConfirmed,
      });
      return con(page, lessonSession);
    }

    if (ctx.input === "2") {
      return this.openQuiz(ctx, prompt);
    }

    if (ctx.input === "3") {
      return this.openProgress(ctx, prompt);
    }

    if (ctx.input === "4") {
      return con(truncateUssdPrompt(`${COMING_SOON}\n\n${prompt}`), {
        ...ctx.session,
        context: { ...ctx.session.context, mainMenuPrompt: prompt },
      });
    }

    if (ctx.input === "5") {
      return this.openCertificates(ctx, prompt);
    }

    return {
      valid: false,
      outbound: { message: withInvalidPrefix(prompt), continueSession: true },
      session: ctx.session,
    };
  }

  private async openQuiz(ctx: UssdHandlerContext, prompt: string): Promise<UssdHandlerResult> {
    if (!this.quizzes || !ctx.session.userId) {
      return con(truncateUssdPrompt(`${COMING_SOON}\n\n${prompt}`), {
        ...ctx.session,
        context: { ...ctx.session.context, mainMenuPrompt: prompt },
      });
    }

    const lookup = await this.quizzes.getQuizForUser(ctx.session.userId);
    if (lookup.status === "ready") {
      const quizSession = createQuizSession(ctx.session.userId, lookup.quiz, {
        ...ctx.session.context,
        mainMenuPrompt: prompt,
      });
      return con(
        formatQuizIntro(lookup.quiz.weekNumber, lookup.quiz.attemptsRemaining),
        quizSession
      );
    }

    if (lookup.status === "locked") {
      return con(
        truncateUssdPrompt(
          `${formatQuizLocked(lookup.weekNumber, lookup.deliveredCount, lookup.needed)}\n\n${prompt}`
        ),
        {
          ...ctx.session,
          context: { ...ctx.session.context, mainMenuPrompt: prompt },
        }
      );
    }

    if (lookup.status === "already_passed") {
      return con(
        truncateUssdPrompt(`Week ${lookup.weekNumber} quiz already passed.\n\n${prompt}`),
        { ...ctx.session, context: { ...ctx.session.context, mainMenuPrompt: prompt } }
      );
    }

    if (lookup.status === "blocked" || lookup.status === "max_attempts") {
      return con(truncateUssdPrompt(`Week ${lookup.weekNumber} quiz blocked.\n\n${prompt}`), {
        ...ctx.session,
        context: { ...ctx.session.context, mainMenuPrompt: prompt },
      });
    }

    return con(truncateUssdPrompt(`Quiz unavailable.\n\n${prompt}`), {
      ...ctx.session,
      context: { ...ctx.session.context, mainMenuPrompt: prompt },
    });
  }

  private async openProgress(ctx: UssdHandlerContext, prompt: string): Promise<UssdHandlerResult> {
    if (!this.progress || !ctx.session.userId) {
      return con(truncateUssdPrompt(`${COMING_SOON}\n\n${prompt}`), {
        ...ctx.session,
        context: { ...ctx.session.context, mainMenuPrompt: prompt },
      });
    }

    const lookup = await this.progress.getProgress(ctx.session.userId);
    if (lookup.status !== "ok") {
      return con(truncateUssdPrompt(`${NO_PROGRESS}\n\n${prompt}`), {
        ...ctx.session,
        context: { ...ctx.session.context, mainMenuPrompt: prompt },
      });
    }

    const progressSession = createProgressSession(ctx.session.userId, lookup.progress, {
      ...ctx.session.context,
      mainMenuPrompt: prompt,
      currentWeek: lookup.progress.currentWeek,
      currentLesson: lookup.progress.currentLesson,
      totalLessons: lookup.progress.totalLessons,
      courseTitle: lookup.progress.courseTitle,
    });
    return con(formatProgressScreen(lookup.progress), progressSession);
  }

  private async openCertificates(
    ctx: UssdHandlerContext,
    prompt: string
  ): Promise<UssdHandlerResult> {
    if (!this.certificates || !ctx.session.userId) {
      return con(truncateUssdPrompt(`${COMING_SOON}\n\n${prompt}`), {
        ...ctx.session,
        context: { ...ctx.session.context, mainMenuPrompt: prompt },
      });
    }

    const lookup = await this.certificates.listCertificates(ctx.session.userId);
    const certs = lookup.status === "issued" ? lookup.certificates : [];
    const screen =
      certs.length > 0 ? formatCertificateScreen(certs[0]!) : formatCertificateEmptyScreen();
    const certSession = createCertificateSession(ctx.session.userId, certs, {
      ...ctx.session.context,
      mainMenuPrompt: prompt,
    });
    return con(screen, certSession);
  }
}

export function createMainMenuSession(
  userId: string,
  summary: UssdActiveEnrolmentSummary,
  firstName?: string
): UssdSessionState {
  const prompt = formatMainMenuPrompt(summary, firstName);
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
      ...(firstName ? { firstName } : {}),
    },
    updatedAt: new Date().toISOString(),
  };
}
