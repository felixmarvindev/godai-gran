import { describe, expect, it } from "vitest";
import { allRecapLessonsConfirmed, missedQuestionPositions } from "./remediation.js";

describe("remediation helpers (S9-05)", () => {
  it("finds missed question positions from answers", () => {
    const questions = [1, 2, 3].map((position) => ({
      position,
      options: [
        { label: "A", text: "Wrong", isCorrect: false },
        { label: "C", text: "Correct", isCorrect: true },
      ],
    }));
    expect(missedQuestionPositions(questions, ["C", "A", "C"])).toEqual([2]);
  });

  it("requires all recap lessons confirmed", () => {
    expect(allRecapLessonsConfirmed(["a", "b"], ["a"])).toBe(false);
    expect(allRecapLessonsConfirmed(["a", "b"], ["b", "a"])).toBe(true);
    expect(allRecapLessonsConfirmed([], [])).toBe(true);
  });
});
