import type { LlmClient } from "@godai/platform-kernel";
import {
  countWords,
  LESSON_WORD_COUNT_MAX,
  LESSON_WORD_COUNT_MIN,
  validateLessonForPublish,
} from "@godai/gran";
import {
  expandLessonDeterministically,
  type ExpandLessonInput,
} from "./deterministic-lesson-expander.js";

const SYSTEM_PROMPT = `You are a Kenya avocado agronomy content writer for GRAN (Godai) farmer training.
Write clear, practical WhatsApp/USSD lesson bodies for smallholder farmers.
Rules:
- Output ONLY the lesson body text (no markdown headings, no bullet lists of metadata).
- Target ${LESSON_WORD_COUNT_MIN}-${LESSON_WORD_COUNT_MAX} English words.
- One idea per short paragraph; actionable farm language; mention Kenya/HCDA context when relevant.
- Do not invent pesticide brand claims; stay general and safety-first.`;

export type ExpandLessonResult = {
  bodyText: string;
  wordCount: number;
  provider: string;
  model: string;
};

function trimToMaxWords(text: string, max: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= max) return words.join(" ");
  return words.slice(0, max).join(" ");
}

/**
 * Expand a stub lesson to publishable length via LLM, with deterministic fallback (S8-12).
 */
export async function expandLessonDraft(
  input: ExpandLessonInput,
  llm: LlmClient | null
): Promise<ExpandLessonResult> {
  if (!llm) {
    const bodyText = expandLessonDeterministically(input);
    const check = validateLessonForPublish(bodyText);
    if (!check.ok) {
      throw new Error(`Deterministic expand failed validation: ${check.reason}`);
    }
    return {
      bodyText,
      wordCount: check.wordCount,
      provider: "deterministic",
      model: "studio-v1",
    };
  }

  const user = `Course overview:
${input.courseOverview}

Week ${input.weekNumber} topic: ${input.weekTopic}
Lesson title: ${input.title}

Stub body to expand:
${input.stubBody}

Rewrite/expand into a full lesson body of ${LESSON_WORD_COUNT_MIN}-${LESSON_WORD_COUNT_MAX} words.`;

  const first = await llm.complete({
    system: SYSTEM_PROMPT,
    user,
    maxTokens: 700,
    temperature: 0.35,
  });

  let bodyText = first.text.replace(/^#+\s.*$/gm, "").trim();
  let check = validateLessonForPublish(bodyText);

  if (!check.ok && check.wordCount > LESSON_WORD_COUNT_MAX) {
    bodyText = trimToMaxWords(bodyText, LESSON_WORD_COUNT_MAX);
    check = validateLessonForPublish(bodyText);
  }

  if (!check.ok && check.wordCount < LESSON_WORD_COUNT_MIN) {
    const retry = await llm.complete({
      system: SYSTEM_PROMPT,
      user: `${user}\n\nPrevious draft had ${countWords(bodyText)} words (too short). Expand further to at least ${LESSON_WORD_COUNT_MIN} words without exceeding ${LESSON_WORD_COUNT_MAX}.`,
      maxTokens: 800,
      temperature: 0.3,
    });
    bodyText = retry.text.replace(/^#+\s.*$/gm, "").trim();
    if (countWords(bodyText) > LESSON_WORD_COUNT_MAX) {
      bodyText = trimToMaxWords(bodyText, LESSON_WORD_COUNT_MAX);
    }
    check = validateLessonForPublish(bodyText);
  }

  if (!check.ok) {
    // Last resort: deterministic so the studio action still unblocks review.
    const fallback = expandLessonDeterministically(input);
    const fb = validateLessonForPublish(fallback);
    if (!fb.ok) {
      throw new Error(`LLM expand failed validation: ${check.reason}`);
    }
    return {
      bodyText: fallback,
      wordCount: fb.wordCount,
      provider: `${first.provider}+deterministic-fallback`,
      model: first.model,
    };
  }

  return {
    bodyText,
    wordCount: check.wordCount,
    provider: first.provider,
    model: first.model,
  };
}
