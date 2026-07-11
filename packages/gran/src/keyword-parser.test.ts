import { describe, expect, it } from "vitest";
import { normalizeKeywordText, parseKeyword } from "./keyword-parser.js";

describe("normalizeKeywordText", () => {
  it("trims and uppercases", () => {
    expect(normalizeKeywordText("  done  ")).toBe("DONE");
  });
});

describe("parseKeyword", () => {
  it.each([
    ["1", "confirm_read"],
    ["read", "confirm_read"],
    ["YES", "confirm_read"],
    ["DONE", "submit_assignment"],
    ["help", "help"],
    ["STOP", "stop"],
    ["pause", "stop"],
    ["RESUME", "resume"],
    ["start", "resume"],
    ["QUIZ", "quiz"],
    ["PROGRESS", "progress"],
    ["CERT", "cert"],
    ["hello", "unknown"],
    ["", "unknown"],
  ] as const)("maps %j → %s", (input, type) => {
    expect(parseKeyword(input).type).toBe(type);
  });
});
