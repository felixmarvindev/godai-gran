import { describe, expect, it } from "vitest";
import { countWords, LESSON_WORD_COUNT_MAX, LESSON_WORD_COUNT_MIN } from "@godai/gran";
import { expandLessonDeterministically } from "./deterministic-lesson-expander.js";
import { expandLessonDraft } from "./expand-lesson.js";

const sample = {
  title: "Introduction to the Avocado Value Chain",
  stubBody: "Welcome to GRAN Avocado Training! Learn how to improve quality.",
  weekNumber: 1,
  weekTopic: "Introduction to the Avocado Value Chain",
  courseOverview: "10 weeks Commercial Avocado Farming for Kenya smallholders.",
};

describe("expandLessonDeterministically (S8-12)", () => {
  it("produces a body within 160–300 words", () => {
    const body = expandLessonDeterministically(sample);
    const words = countWords(body);
    expect(words).toBeGreaterThanOrEqual(LESSON_WORD_COUNT_MIN);
    expect(words).toBeLessThanOrEqual(LESSON_WORD_COUNT_MAX);
    expect(body).toContain("Welcome to GRAN");
  });
});

describe("expandLessonDraft (S8-12)", () => {
  it("uses deterministic path when llm is null", async () => {
    const result = await expandLessonDraft(sample, null);
    expect(result.provider).toBe("deterministic");
    expect(result.wordCount).toBeGreaterThanOrEqual(LESSON_WORD_COUNT_MIN);
  });

  it("accepts LLM output in band", async () => {
    const words = Array.from({ length: 180 }, () => "farm").join(" ");
    const result = await expandLessonDraft(sample, {
      complete: async () => ({ text: words, provider: "test", model: "mock" }),
    });
    expect(result.provider).toBe("test");
    expect(result.wordCount).toBe(180);
  });
});
