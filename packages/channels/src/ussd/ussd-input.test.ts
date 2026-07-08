import { describe, expect, it } from "vitest";
import { parseUssdInput } from "./ussd-input.js";

describe("parseUssdInput", () => {
  it("returns empty input on first dial", () => {
    expect(parseUssdInput("")).toEqual({ input: "", segments: [] });
  });

  it("returns latest segment on subsequent inputs", () => {
    expect(parseUssdInput("1", "")).toEqual({ input: "1", segments: ["1"] });
    expect(parseUssdInput("1*Jane", "1")).toEqual({
      input: "Jane",
      segments: ["1", "Jane"],
    });
  });

  it("returns empty input when text unchanged", () => {
    expect(parseUssdInput("1*Jane", "1*Jane")).toEqual({
      input: "",
      segments: ["1", "Jane"],
    });
  });
});
