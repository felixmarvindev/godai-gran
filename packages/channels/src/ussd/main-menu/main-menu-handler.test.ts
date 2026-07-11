import { describe, expect, it } from "vitest";
import type { UssdInbound } from "../../index.js";
import { UssdEngine } from "../ussd-engine.js";
import { MemoryUssdSessionStore } from "../ussd-session-store.js";
import {
  createMainMenuSession,
  formatMainMenuPrompt,
  MainMenuUssdHandler,
} from "./main-menu-handler.js";

function inbound(overrides: Partial<UssdInbound> = {}): UssdInbound {
  return {
    sessionId: "sess-menu",
    msisdn: "+254712345678",
    text: "",
    serviceCode: "*384#",
    ...overrides,
  };
}

const summary = {
  courseTitle: "Commercial Avocado Farming",
  currentWeek: 3,
  currentLesson: 13,
  totalLessons: 50,
};

describe("MainMenuUssdHandler", () => {
  it("shows progress header and stub options", async () => {
    const sessions = new MemoryUssdSessionStore();
    const engine = new UssdEngine({
      sessions,
      entryResolver: {
        resolve: async () => createMainMenuSession("user-1", summary),
      },
      handlers: [new MainMenuUssdHandler()],
    });

    const menu = await engine.handle(inbound());
    expect(menu.message).toContain("GRAN — Avocado Farming");
    expect(menu.message).toContain("Week 3 | Lesson 13 of 50");
    expect(menu.continueSession).toBe(true);

    const soon = await engine.handle(inbound({ text: "1" }));
    expect(soon.message).toContain("Available soon");
    expect(soon.continueSession).toBe(true);

    const exit = await engine.handle(inbound({ text: "1*0" }));
    expect(exit.continueSession).toBe(false);
    expect(exit.message).toContain("Goodbye");
  });

  it("formatMainMenuPrompt stays within USSD limit", () => {
    expect(formatMainMenuPrompt(summary).length).toBeLessThanOrEqual(182);
  });
});
