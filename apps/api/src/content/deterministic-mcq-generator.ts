import type { QuizOption } from "@godai/gran";
import { REVIEWED_MCQ_BANK, type McqDraft } from "./reviewed-mcq-bank.js";

export type LessonSnippet = {
  title: string;
  bodyText: string;
};

/**
 * Offline MCQ candidates when LLM_API_KEY is unset (S8-13).
 * Prefer expert-reviewed banks for Weeks 1–2; otherwise derive from lesson snippets.
 */
export function generateMcqDeterministically(input: {
  weekNumber: number;
  weekTopic: string;
  lessons: LessonSnippet[];
}): McqDraft[] {
  const bank = REVIEWED_MCQ_BANK[input.weekNumber];
  if (bank && bank.length === 5) {
    return bank.map((q) => ({
      position: q.position,
      prompt: q.prompt,
      options: q.options.map((o) => ({ ...o })),
    }));
  }

  const lessons =
    input.lessons.length > 0
      ? input.lessons
      : [{ title: input.weekTopic, bodyText: input.weekTopic }];

  return [1, 2, 3, 4, 5].map((position) => {
    const lesson = lessons[(position - 1) % lessons.length]!;
    const focus = lesson.title.replace(/^Week \d+,\s*Lesson \d+:\s*/i, "").trim();
    return {
      position,
      prompt: `For Week ${input.weekNumber} (${input.weekTopic}), which statement best matches good practice on: ${focus}?`,
      options: buildGenericOptions(focus, lesson.bodyText),
    };
  });
}

function buildGenericOptions(focus: string, body: string): QuizOption[] {
  const snippet = body.replace(/\s+/g, " ").trim().slice(0, 80);
  return [
    {
      label: "A",
      text: `Apply sound farm practice related to ${focus.toLowerCase()}`,
      isCorrect: true,
    },
    {
      label: "B",
      text: "Ignore buyer feedback and harvest whenever convenient",
      isCorrect: false,
    },
    {
      label: "C",
      text: "Mix damaged fruit with good fruit to fill crates faster",
      isCorrect: false,
    },
    {
      label: "D",
      text: snippet
        ? `Skip quality checks because ${snippet.slice(0, 40)}…`
        : "Skip all sorting and grading steps",
      isCorrect: false,
    },
  ];
}
