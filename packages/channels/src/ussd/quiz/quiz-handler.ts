import type { UssdFlowHandler, UssdHandlerContext, UssdHandlerResult } from "../ussd-engine.js";
import type { UssdSessionState } from "../ussd-session-store.js";
import { truncateUssdPrompt, withInvalidPrefix } from "../registration/prompts.js";
import { createMainMenuSession, formatMainMenuPrompt } from "../main-menu/main-menu-handler.js";
import type { UssdActiveEnrolmentSummary } from "../enrolment/enrolment-ports.js";
import type { UssdQuizPort, UssdQuizSubmitResult } from "./quiz-ports.js";
import {
  choiceToLabel,
  formatQuizIntro,
  formatQuizQuestion,
  formatQuizResult,
  parseQuizAnswers,
  parseQuizQuestions,
} from "./quiz-session.js";

function con(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: true }, session };
}

function end(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: false }, session };
}

function summaryFromContext(context: UssdSessionState["context"]): UssdActiveEnrolmentSummary {
  return {
    courseTitle: String(context.courseTitle ?? "Learning"),
    currentWeek: Number(context.currentWeek ?? 1),
    currentLesson: Number(context.currentLesson ?? 1),
    totalLessons: Number(context.totalLessons ?? 50),
  };
}

export class QuizUssdHandler implements UssdFlowHandler {
  readonly flow = "quiz" as const;

  constructor(private readonly quizzes: UssdQuizPort) {}

  async handle(ctx: UssdHandlerContext): Promise<UssdHandlerResult> {
    const phase = String(ctx.session.context.quizPhase ?? "intro");

    if (phase === "result") {
      return this.handleResult(ctx);
    }
    if (phase === "question") {
      return this.handleQuestion(ctx);
    }
    return this.handleIntro(ctx);
  }

  private handleIntro(ctx: UssdHandlerContext): UssdHandlerResult {
    const weekNumber = Number(ctx.session.context.quizWeekNumber ?? 1);
    const attemptsRemaining = Number(ctx.session.context.quizAttemptsRemaining ?? 0);
    const intro = formatQuizIntro(weekNumber, attemptsRemaining);

    if (ctx.input === "") {
      return con(intro, { ...ctx.session, screen: 0 });
    }
    if (ctx.input === "0") {
      return this.returnToMainMenu(ctx);
    }
    if (ctx.input === "1") {
      const questions = parseQuizQuestions(ctx.session.context);
      if (questions.length === 0) {
        return end("Quiz unavailable. Dial *384#.", ctx.session);
      }
      const page = formatQuizQuestion(questions[0]!, 0, questions.length);
      return con(page, {
        ...ctx.session,
        screen: 1,
        context: {
          ...ctx.session.context,
          quizPhase: "question",
          quizQuestionIndex: 0,
          quizAnswers: [],
        },
      });
    }
    return {
      valid: false,
      outbound: { message: withInvalidPrefix(intro), continueSession: true },
      session: ctx.session,
    };
  }

  private async handleQuestion(ctx: UssdHandlerContext): Promise<UssdHandlerResult> {
    const questions = parseQuizQuestions(ctx.session.context);
    const questionIndex = Math.min(
      Math.max(0, Number(ctx.session.context.quizQuestionIndex ?? 0)),
      Math.max(0, questions.length - 1)
    );
    const question = questions[questionIndex];
    if (!question) {
      return end("Quiz unavailable. Dial *384#.", ctx.session);
    }
    const page = formatQuizQuestion(question, questionIndex, questions.length);

    if (ctx.input === "") {
      return con(page, { ...ctx.session, screen: questionIndex + 1 });
    }
    if (ctx.input === "0") {
      return this.returnToMainMenu(ctx);
    }

    const label = choiceToLabel(question, ctx.input);
    if (!label) {
      return {
        valid: false,
        outbound: { message: withInvalidPrefix(page), continueSession: true },
        session: ctx.session,
      };
    }

    const answers = [...parseQuizAnswers(ctx.session.context), label];
    const nextIndex = questionIndex + 1;

    if (nextIndex < questions.length) {
      const nextQ = questions[nextIndex]!;
      const nextPage = formatQuizQuestion(nextQ, nextIndex, questions.length);
      return con(nextPage, {
        ...ctx.session,
        screen: nextIndex + 1,
        context: {
          ...ctx.session.context,
          quizQuestionIndex: nextIndex,
          quizAnswers: answers,
        },
      });
    }

    return this.submitAndShowResult(ctx, answers);
  }

  private async submitAndShowResult(
    ctx: UssdHandlerContext,
    answers: string[]
  ): Promise<UssdHandlerResult> {
    const userId = ctx.session.userId;
    const weekNumber = Number(ctx.session.context.quizWeekNumber ?? 1);
    if (!userId) {
      return end("Session error. Dial *384#.", ctx.session);
    }

    const submitted = await this.quizzes.submitAnswers(userId, weekNumber, answers);
    if ("status" in submitted && submitted.status === "error") {
      return end("Could not save quiz. Dial *384#.", ctx.session);
    }

    const result = submitted as UssdQuizSubmitResult;
    const message = formatQuizResult(result);
    return con(message, {
      ...ctx.session,
      screen: 99,
      context: {
        ...ctx.session.context,
        quizPhase: "result",
        quizAnswers: answers,
        quizScore: result.score,
        quizPassed: result.passed,
        currentWeek: result.weekAdvanced ? result.weekNumber + 1 : ctx.session.context.currentWeek,
      },
    });
  }

  private handleResult(ctx: UssdHandlerContext): UssdHandlerResult {
    const result: UssdQuizSubmitResult = {
      score: Number(ctx.session.context.quizScore ?? 0),
      passed: ctx.session.context.quizPassed === true,
      attemptsRemaining: Number(ctx.session.context.quizAttemptsRemaining ?? 0),
      blocked: false,
      weekAdvanced: false,
      weekNumber: Number(ctx.session.context.quizWeekNumber ?? 1),
    };
    const message = formatQuizResult(result);

    if (ctx.input === "" || ctx.input === "0" || ctx.input === "1") {
      return this.returnToMainMenu(ctx);
    }
    return {
      valid: false,
      outbound: { message: withInvalidPrefix(message), continueSession: true },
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

/** @internal used when locked message shown from main menu */
export function quizLockedMessage(
  weekNumber: number,
  deliveredCount: number,
  needed: number
): string {
  return truncateUssdPrompt(
    `Week ${weekNumber} quiz locked.\nLessons ${deliveredCount}/${needed}.\nDial *384# later.`
  );
}
