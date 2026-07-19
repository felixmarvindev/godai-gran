import { describe, expect, it } from "vitest";
import { generateMcqDeterministically } from "./deterministic-mcq-generator.js";
import { generateMcqDrafts, questionContentChanged } from "./generate-mcq.js";

describe("generateMcqDeterministically (S8-13)", () => {
  it("returns reviewed bank for week 1 with 4 options each", () => {
    const qs = generateMcqDeterministically({
      weekNumber: 1,
      weekTopic: "Introduction to the Avocado Value Chain",
      lessons: [],
    });
    expect(qs).toHaveLength(5);
    for (const q of qs) {
      expect(q.options).toHaveLength(4);
      expect(q.options.filter((o) => o.isCorrect)).toHaveLength(1);
    }
    expect(qs[0]!.prompt).toMatch(/value chain/i);
  });
});

describe("generateMcqDrafts (S8-13)", () => {
  it("uses deterministic path when llm is null", async () => {
    const result = await generateMcqDrafts(
      {
        weekNumber: 2,
        weekTopic: "Understanding Avocado Quality",
        courseOverview: "overview",
        lessons: [{ title: "Quality", bodyText: "Quality avocados are mature." }],
      },
      null
    );
    expect(result.provider).toBe("deterministic");
    expect(result.questions).toHaveLength(5);
  });
});

describe("questionContentChanged", () => {
  it("detects prompt edits for edit-rate", () => {
    const before = {
      prompt: "Q1",
      options: [{ label: "A", text: "x", isCorrect: true }],
    };
    const after = {
      prompt: "Q1 edited",
      options: [{ label: "A", text: "x", isCorrect: true }],
    };
    expect(questionContentChanged(before, after)).toEqual({
      edited: true,
      fieldsChanged: ["prompt"],
    });
  });
});
