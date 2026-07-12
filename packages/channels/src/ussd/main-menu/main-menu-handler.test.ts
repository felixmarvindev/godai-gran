import { describe, expect, it, vi } from "vitest";
import type { UssdInbound } from "../../index.js";
import { UssdEngine } from "../ussd-engine.js";
import { MemoryUssdSessionStore } from "../ussd-session-store.js";
import {
  createMainMenuSession,
  formatMainMenuPrompt,
  MainMenuUssdHandler,
} from "./main-menu-handler.js";
import { LessonUssdHandler } from "../lesson/lesson-handler.js";
import type { UssdLessonPort } from "../lesson/lesson-ports.js";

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
  it("shows progress header; option 1 opens lesson when port provided", async () => {
    const lessons: UssdLessonPort = {
      getTodaysLesson: vi.fn(async () => ({
        lessonId: "l1",
        title: "Intro",
        weekNumber: 3,
        dayOfWeek: 1,
        screens: ["Body of today's lesson for USSD pull."],
        alreadyConfirmed: false,
      })),
      confirmRead: vi.fn(async () => true),
    };
    const sessions = new MemoryUssdSessionStore();
    const engine = new UssdEngine({
      sessions,
      entryResolver: {
        resolve: async () => createMainMenuSession("user-1", summary),
      },
      handlers: [new MainMenuUssdHandler(lessons), new LessonUssdHandler(lessons)],
    });

    const menu = await engine.handle(inbound());
    expect(menu.message).toContain("GRAN — Avocado Farming");
    expect(menu.message).toContain("Week 3 | Lesson 13 of 50");
    expect(menu.continueSession).toBe(true);

    const lesson = await engine.handle(inbound({ text: "1" }));
    expect(lesson.message).toContain("today's lesson");
    expect(lesson.message).toContain("Confirm read");
    expect(lesson.continueSession).toBe(true);

    const exit = await engine.handle(inbound({ text: "1*0" }));
    expect(exit.message).toContain("GRAN —");
  });

  it("stubs options 4–5 and exits on 0", async () => {
    const sessions = new MemoryUssdSessionStore();
    const engine = new UssdEngine({
      sessions,
      entryResolver: {
        resolve: async () => createMainMenuSession("user-1", summary),
      },
      handlers: [new MainMenuUssdHandler()],
    });

    await engine.handle(inbound());
    const soon = await engine.handle(inbound({ text: "4" }));
    expect(soon.message).toContain("Available soon");

    const exit = await engine.handle(inbound({ text: "4*0" }));
    expect(exit.continueSession).toBe(false);
    expect(exit.message).toContain("Goodbye");
  });

  it("formatMainMenuPrompt stays within USSD limit", () => {
    expect(formatMainMenuPrompt(summary).length).toBeLessThanOrEqual(182);
  });
});
