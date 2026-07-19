import type { QuizQuestionDto } from "./types.js";

/**
 * Question position (1–5) maps to lesson dayOfWeek for the same course week (seed convention).
 */
export function missedQuestionPositions(
  questions: ReadonlyArray<Pick<QuizQuestionDto, "position" | "options">>,
  answers: ReadonlyArray<string>
): number[] {
  const missed: number[] = [];
  for (let i = 0; i < questions.length; i += 1) {
    const question = questions[i];
    if (!question) continue;
    const answer = answers[i]?.trim().toUpperCase();
    const correct = question.options.find((o) => o.isCorrect);
    const ok = Boolean(correct && answer && correct.label.toUpperCase() === answer);
    if (!ok) {
      missed.push(question.position);
    }
  }
  return missed;
}

export function parseStringIdArray(json: unknown): string[] {
  if (!Array.isArray(json)) return [];
  return json.filter((x): x is string => typeof x === "string");
}

export function allRecapLessonsConfirmed(
  recapLessonIds: ReadonlyArray<string>,
  confirmedLessonIds: ReadonlyArray<string>
): boolean {
  if (recapLessonIds.length === 0) return true;
  const confirmed = new Set(confirmedLessonIds);
  return recapLessonIds.every((id) => confirmed.has(id));
}
