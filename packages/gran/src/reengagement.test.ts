import { describe, expect, it } from "vitest";
import {
  REENGAGEMENT_INACTIVE_DAYS,
  buildReengagementMessage,
  reengagementCutoff,
  reengagementEpisodeKey,
  reengagementIdempotencyKey,
} from "./reengagement.js";

describe("reengagement (S9-03)", () => {
  it("uses 14-day inactive default", () => {
    expect(REENGAGEMENT_INACTIVE_DAYS).toBe(14);
    const now = new Date("2026-07-19T12:00:00.000Z");
    const cutoff = reengagementCutoff(now);
    expect(cutoff.toISOString().slice(0, 10)).toBe("2026-07-05");
  });

  it("builds episode + idempotency keys once per inactivity episode", () => {
    const episode = reengagementEpisodeKey(new Date("2026-07-01T08:00:00.000Z"));
    expect(episode).toBe("2026-07-01");
    expect(reengagementIdempotencyKey("u1", "e1", episode, "whatsapp")).toBe(
      "reengagement:u1:e1:2026-07-01:whatsapp"
    );
  });

  it("formats learner-facing copy", () => {
    const msg = buildReengagementMessage({
      fullName: "Jane Farmer",
      courseName: "Commercial Avocado Farming",
      weekNumber: 3,
      lessonsRemaining: 40,
    });
    expect(msg).toContain("Jane");
    expect(msg).toContain("Week 3");
    expect(msg).toContain("40 lessons");
    expect(msg).toContain("*384#");
  });
});
