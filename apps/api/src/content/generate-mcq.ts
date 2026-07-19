import type { LlmClient } from "@godai/platform-kernel";
import type { QuizOption } from "@godai/gran";
import { generateMcqDeterministically, type LessonSnippet } from "./deterministic-mcq-generator.js";
import type { McqDraft } from "./reviewed-mcq-bank.js";

export type GenerateMcqResult = {
  questions: McqDraft[];
  provider: string;
  model: string;
};

function normalizeOptions(raw: unknown): QuizOption[] | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const labels = ["A", "B", "C", "D"];
  const options: QuizOption[] = [];
  for (let i = 0; i < 4; i += 1) {
    const item = raw[i];
    if (typeof item !== "object" || item === null) return null;
    const text = "text" in item ? String((item as { text: unknown }).text) : "";
    const isCorrect =
      "isCorrect" in item
        ? Boolean((item as { isCorrect: unknown }).isCorrect)
        : "is_correct" in item
          ? Boolean((item as { is_correct: unknown }).is_correct)
          : false;
    if (!text.trim()) return null;
    options.push({ label: labels[i]!, text: text.trim().slice(0, 200), isCorrect });
  }
  if (options.filter((o) => o.isCorrect).length !== 1) return null;
  return options;
}

function parseLlmMcqs(text: string): McqDraft[] | null {
  const jsonMatch = /\{[\s\S]*\}|\[[\s\S]*\]/.exec(text);
  if (!jsonMatch) return null;
  try {
    const parsed = JSON.parse(jsonMatch[0]) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : typeof parsed === "object" &&
          parsed !== null &&
          "questions" in parsed &&
          Array.isArray((parsed as { questions: unknown }).questions)
        ? (parsed as { questions: unknown[] }).questions
        : null;
    if (!list || list.length !== 5) return null;

    const questions: McqDraft[] = [];
    for (let i = 0; i < 5; i += 1) {
      const row = list[i];
      if (typeof row !== "object" || row === null) return null;
      const prompt = "prompt" in row ? String((row as { prompt: unknown }).prompt).trim() : "";
      const options = normalizeOptions((row as { options?: unknown }).options);
      if (!prompt || !options) return null;
      questions.push({ position: i + 1, prompt: prompt.slice(0, 500), options });
    }
    return questions;
  } catch {
    return null;
  }
}

/**
 * Generate 5 MCQ candidates from week lesson bodies (S8-13).
 */
export async function generateMcqDrafts(
  input: {
    weekNumber: number;
    weekTopic: string;
    courseOverview: string;
    lessons: LessonSnippet[];
  },
  llm: LlmClient | null
): Promise<GenerateMcqResult> {
  if (!llm) {
    return {
      questions: generateMcqDeterministically(input),
      provider: "deterministic",
      model: "reviewed-bank-v1",
    };
  }

  const lessonBlock = input.lessons
    .map((l, i) => `Lesson ${i + 1}: ${l.title}\n${l.bodyText.slice(0, 600)}`)
    .join("\n\n");

  const completion = await llm.complete({
    system: `You write Kenya avocado farmer quiz MCQs for GRAN.
Return ONLY JSON: {"questions":[{"prompt":"...","options":[{"text":"...","isCorrect":bool},...]}]}
Exactly 5 questions, each with exactly 4 options and exactly one isCorrect=true.
Practical English; no pesticide brand claims.`,
    user: `Course overview:
${input.courseOverview}

Week ${input.weekNumber}: ${input.weekTopic}

Lesson bodies:
${lessonBlock || "(no lessons — invent from week topic)"}

Generate 5 MCQs testing this week's ideas.`,
    maxTokens: 1200,
    temperature: 0.3,
  });

  const parsed = parseLlmMcqs(completion.text);
  if (!parsed) {
    return {
      questions: generateMcqDeterministically(input),
      provider: `${completion.provider}+deterministic-fallback`,
      model: completion.model,
    };
  }

  return {
    questions: parsed,
    provider: completion.provider,
    model: completion.model,
  };
}

export function questionContentChanged(
  before: { prompt: string; options: QuizOption[] },
  after: { prompt: string; options: QuizOption[] }
): { edited: boolean; fieldsChanged: string[] } {
  const fieldsChanged: string[] = [];
  if (before.prompt.trim() !== after.prompt.trim()) {
    fieldsChanged.push("prompt");
  }
  const beforeOpts = JSON.stringify(
    before.options.map((o) => ({ label: o.label, text: o.text, isCorrect: o.isCorrect }))
  );
  const afterOpts = JSON.stringify(
    after.options.map((o) => ({ label: o.label, text: o.text, isCorrect: o.isCorrect }))
  );
  if (beforeOpts !== afterOpts) {
    fieldsChanged.push("options");
  }
  return { edited: fieldsChanged.length > 0, fieldsChanged };
}
