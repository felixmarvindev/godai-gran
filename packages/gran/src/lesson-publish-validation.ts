import { countWords } from "./lesson-chunk.js";

export const LESSON_WORD_COUNT_MIN = 160;
export const LESSON_WORD_COUNT_MAX = 300;

export type PublishValidationResult =
  { ok: true; wordCount: number } | { ok: false; wordCount: number; reason: string };

/** S3-10: reject publish when body is outside 160–300 words (unless allowShort). */
export function validateLessonForPublish(
  bodyText: string,
  options?: { allowShort?: boolean }
): PublishValidationResult {
  const wordCount = countWords(bodyText);

  if (options?.allowShort) {
    if (wordCount < 1) {
      return { ok: false, wordCount, reason: "Lesson body is empty" };
    }
    return { ok: true, wordCount };
  }

  if (wordCount < LESSON_WORD_COUNT_MIN) {
    return {
      ok: false,
      wordCount,
      reason: `Word count ${wordCount} is below ${LESSON_WORD_COUNT_MIN} (expand content or use --allow-short for stub publish)`,
    };
  }

  if (wordCount > LESSON_WORD_COUNT_MAX) {
    return {
      ok: false,
      wordCount,
      reason: `Word count ${wordCount} exceeds ${LESSON_WORD_COUNT_MAX}`,
    };
  }

  return { ok: true, wordCount };
}
