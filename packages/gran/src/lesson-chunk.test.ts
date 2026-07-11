import { describe, expect, it } from "vitest";
import { chunkLessonForUssd, countWords } from "./lesson-chunk.js";
import {
  LESSON_WORD_COUNT_MAX,
  LESSON_WORD_COUNT_MIN,
  validateLessonForPublish,
} from "./lesson-publish-validation.js";

describe("chunkLessonForUssd", () => {
  it("returns single screen for short text", () => {
    expect(chunkLessonForUssd("Hello farmers.")).toEqual(["Hello farmers."]);
  });

  it("splits long text into screens of max 182 chars", () => {
    const words = Array.from({ length: 80 }, (_, i) => `word${i}`).join(" ");
    const screens = chunkLessonForUssd(words, 182, 5);
    expect(screens.length).toBeGreaterThan(1);
    expect(screens.length).toBeLessThanOrEqual(5);
    for (const screen of screens) {
      expect(screen.length).toBeLessThanOrEqual(182);
    }
  });
});

describe("validateLessonForPublish", () => {
  it("rejects short stub content without allowShort", () => {
    const body = "Welcome to GRAN Avocado Training!";
    const result = validateLessonForPublish(body);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.wordCount).toBeLessThan(LESSON_WORD_COUNT_MIN);
    }
  });

  it("allows short stubs with allowShort", () => {
    const result = validateLessonForPublish("Short stub body for pilot.", { allowShort: true });
    expect(result.ok).toBe(true);
  });

  it("accepts 160–300 word body", () => {
    const body = Array.from({ length: 180 }, () => "avocado").join(" ");
    const result = validateLessonForPublish(body);
    expect(result.ok).toBe(true);
    expect(countWords(body)).toBeGreaterThanOrEqual(LESSON_WORD_COUNT_MIN);
    expect(countWords(body)).toBeLessThanOrEqual(LESSON_WORD_COUNT_MAX);
  });
});
