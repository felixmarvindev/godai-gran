import { USSD_MENU_VERSION, type UssdSessionState } from "../ussd-session-store.js";
import { truncateUssdPrompt } from "../registration/prompts.js";
import type { UssdQuizQuestionView, UssdQuizReady, UssdQuizSubmitResult } from "./quiz-ports.js";

export function formatQuizIntro(weekNumber: number, attemptsRemaining: number): string {
  return truncateUssdPrompt(
    [
      `Week ${weekNumber} Quiz`,
      "5 Qs, pass 4/5.",
      `Attempts left: ${attemptsRemaining}`,
      "1. Start",
      "0. Menu",
    ].join("\n")
  );
}

export function formatQuizQuestion(
  question: UssdQuizQuestionView,
  questionIndex: number,
  total: number
): string {
  const header = `Q${questionIndex + 1}/${total}: `;
  const optionLines = question.options.slice(0, 4).map((opt, i) => {
    const text = opt.text.length > 28 ? `${opt.text.slice(0, 27)}…` : opt.text;
    return `${i + 1}. ${text}`;
  });
  const footer = optionLines.join("\n");
  const budget = 182 - header.length - footer.length - 1;
  let prompt = question.prompt;
  if (prompt.length > budget) {
    prompt = `${prompt.slice(0, Math.max(0, budget - 1)).trimEnd()}…`;
  }
  return truncateUssdPrompt(`${header}${prompt}\n${footer}`);
}

export function formatQuizResult(result: UssdQuizSubmitResult): string {
  const score = `${result.score}/5`;
  if (result.passed) {
    return truncateUssdPrompt(`Passed ${score}!\nWeek ${result.weekNumber + 1} unlocked.\n0. Menu`);
  }
  if (result.blocked) {
    return truncateUssdPrompt(`Score ${score}. Week blocked.\n0. Menu`);
  }
  return truncateUssdPrompt(`Score ${score}. Retakes: ${result.attemptsRemaining}\n0. Menu`);
}

export function formatQuizLocked(
  weekNumber: number,
  deliveredCount: number,
  needed: number
): string {
  return truncateUssdPrompt(
    `Week ${weekNumber} quiz locked.\nLessons ${deliveredCount}/${needed}.\n0. Menu`
  );
}

/** Map user choice 1–N to option label (A/B/C…). */
export function choiceToLabel(question: UssdQuizQuestionView, choice: string): string | null {
  const index = Number.parseInt(choice, 10) - 1;
  if (!Number.isFinite(index) || index < 0 || index >= question.options.length) {
    return null;
  }
  return question.options[index]?.label ?? null;
}

export function createQuizSession(
  userId: string,
  quiz: UssdQuizReady,
  menuContext: UssdSessionState["context"] = {}
): UssdSessionState {
  return {
    flow: "quiz",
    screen: 0,
    menuVersion: USSD_MENU_VERSION,
    userId,
    context: {
      ...menuContext,
      quizPhase: "intro",
      quizWeekNumber: quiz.weekNumber,
      quizId: quiz.quizId,
      quizAttemptsRemaining: quiz.attemptsRemaining,
      quizQuestions: quiz.questions,
      quizAnswers: [],
      quizQuestionIndex: 0,
    },
    updatedAt: new Date().toISOString(),
  };
}

export function parseQuizQuestions(context: UssdSessionState["context"]): UssdQuizQuestionView[] {
  const raw = context.quizQuestions;
  if (!Array.isArray(raw)) return [];
  const out: UssdQuizQuestionView[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const row = item as Record<string, unknown>;
    if (typeof row.position !== "number" || typeof row.prompt !== "string") continue;
    if (!Array.isArray(row.options)) continue;
    const options = row.options
      .filter(
        (o): o is UssdQuizQuestionView["options"][number] =>
          typeof o === "object" &&
          o !== null &&
          typeof (o as { label?: unknown }).label === "string" &&
          typeof (o as { text?: unknown }).text === "string"
      )
      .map((o) => ({ label: o.label, text: o.text }));
    out.push({ position: row.position, prompt: row.prompt, options });
  }
  return out;
}

export function parseQuizAnswers(context: UssdSessionState["context"]): string[] {
  const raw = context.quizAnswers;
  if (!Array.isArray(raw) || !raw.every((a) => typeof a === "string")) {
    return [];
  }
  return raw as string[];
}
