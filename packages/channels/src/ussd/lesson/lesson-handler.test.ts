import { describe, expect, it, vi } from "vitest";
import type { UssdInbound } from "../../index.js";
import { UssdEngine } from "../ussd-engine.js";
import { MemoryUssdSessionStore } from "../ussd-session-store.js";
import { USSD_MAX_PROMPT_CHARS } from "../registration/prompts.js";
import { createMainMenuSession, MainMenuUssdHandler } from "../main-menu/main-menu-handler.js";
import {
  createLessonSession,
  formatLessonPage,
  lessonWeekDayLabel,
  ussdLessonBodyCharBudget,
} from "./lesson-session.js";
import { LessonUssdHandler } from "./lesson-handler.js";
import type { UssdLessonPort, UssdTodaysLesson } from "./lesson-ports.js";

function inbound(overrides: Partial<UssdInbound> = {}): UssdInbound {
  return {
    sessionId: "sess-lesson",
    msisdn: "+254712345678",
    text: "",
    serviceCode: "*384#",
    ...overrides,
  };
}

const summary = {
  courseTitle: "Commercial Avocado Farming",
  currentWeek: 1,
  currentLesson: 1,
  totalLessons: 50,
};

const lesson: UssdTodaysLesson = {
  lessonId: "lesson-1",
  title: "Intro",
  weekNumber: 1,
  dayOfWeek: 1,
  screens: [
    "Plant healthy seedlings in well-drained soils for better yields.",
    "Keep mulch clear of the stem and water deeply twice a week.",
    "Prune lightly after harvest to shape the canopy.",
  ],
  alreadyConfirmed: false,
};

function createLessonPort(overrides: Partial<UssdLessonPort> = {}): UssdLessonPort {
  return {
    getTodaysLesson: vi.fn(async () => lesson),
    confirmRead: vi.fn(async () => true),
    ...overrides,
  };
}

describe("formatLessonPage", () => {
  it("uses short W1D1 header and stays within USSD char limit", () => {
    const page = formatLessonPage({
      screens: lesson.screens,
      pageIndex: 0,
      title: lessonWeekDayLabel(1, 1),
    });
    expect(page.startsWith("W1D1")).toBe(true);
    expect(page).not.toContain("Introduction to the Avocado");
    expect(page.length).toBeLessThanOrEqual(USSD_MAX_PROMPT_CHARS);
    expect(page).toContain("1. Continue");
    expect(page).toContain("(1/3)");
  });

  it("shows Confirm read on last screen", () => {
    const page = formatLessonPage({
      screens: lesson.screens,
      pageIndex: 2,
      title: "W1D1",
    });
    expect(page).toContain("1. Confirm read");
    expect(page.length).toBeLessThanOrEqual(USSD_MAX_PROMPT_CHARS);
  });

  it("fits stub week-1 body without ellipsis when header is short", () => {
    const body =
      "Welcome to GRAN Avocado Training! Learn how to improve quality, increase profits, access markets & grow your avocado business.";
    expect(body.length).toBeLessThanOrEqual(ussdLessonBodyCharBudget(1));
    const page = formatLessonPage({
      screens: [body],
      pageIndex: 0,
      title: "W1D1",
    });
    expect(page).toContain("grow your avocado business");
    expect(page).not.toContain("…");
    expect(page).toContain("1. Confirm read");
    expect(page.length).toBeLessThanOrEqual(USSD_MAX_PROMPT_CHARS);
  });
});

describe("LessonUssdHandler + MainMenu option 1 (S4-11/S4-12)", () => {
  it("opens lesson from main menu option 1 and paginates ≤5 screens", async () => {
    const lessons = createLessonPort();
    const sessions = new MemoryUssdSessionStore();
    const engine = new UssdEngine({
      sessions,
      entryResolver: {
        resolve: async () => createMainMenuSession("user-1", summary, "Jane"),
      },
      handlers: [new MainMenuUssdHandler(lessons), new LessonUssdHandler(lessons)],
    });

    const menu = await engine.handle(inbound());
    expect(menu.message).toContain("Read Today's Lesson");

    const page1 = await engine.handle(inbound({ text: "1" }));
    expect(page1.message).toContain("Plant healthy seedlings");
    expect(page1.message).toContain("1. Continue");
    expect(page1.message).toMatch(/^W1D1/);
    expect(page1.continueSession).toBe(true);
    expect(lessons.getTodaysLesson).toHaveBeenCalledWith("user-1");

    const page2 = await engine.handle(inbound({ text: "1*1" }));
    expect(page2.message).toContain("(2/3)");
    expect(page2.message).toContain("Keep mulch");

    const page3 = await engine.handle(inbound({ text: "1*1*1" }));
    expect(page3.message).toContain("Confirm read");
  });

  it("restarts from page 1 on option 2", async () => {
    const lessons = createLessonPort();
    const sessions = new MemoryUssdSessionStore();
    const engine = new UssdEngine({
      sessions,
      entryResolver: {
        resolve: async () =>
          createLessonSession("user-1", lesson, {
            courseTitle: summary.courseTitle,
            currentWeek: summary.currentWeek,
            currentLesson: summary.currentLesson,
            totalLessons: summary.totalLessons,
          }),
      },
      handlers: [new MainMenuUssdHandler(lessons), new LessonUssdHandler(lessons)],
    });

    await engine.handle(inbound({ text: "" }));
    await engine.handle(inbound({ text: "1" }));
    const restarted = await engine.handle(inbound({ text: "1*2" }));
    expect(restarted.message).toContain("(1/3)");
    expect(restarted.message).toContain("Plant healthy seedlings");
  });

  it("returns to main menu on 0", async () => {
    const lessons = createLessonPort();
    const sessions = new MemoryUssdSessionStore();
    const engine = new UssdEngine({
      sessions,
      entryResolver: {
        resolve: async () =>
          createLessonSession("user-1", lesson, {
            courseTitle: summary.courseTitle,
            currentWeek: summary.currentWeek,
            currentLesson: summary.currentLesson,
            totalLessons: summary.totalLessons,
            firstName: "Jane",
          }),
      },
      handlers: [new MainMenuUssdHandler(lessons), new LessonUssdHandler(lessons)],
    });

    await engine.handle(inbound());
    const menu = await engine.handle(inbound({ text: "0" }));
    expect(menu.message).toContain("GRAN —");
    expect(menu.message).toContain("Read Today's Lesson");
  });

  it("confirms read on last screen and returns to menu", async () => {
    const lessons = createLessonPort();
    const sessions = new MemoryUssdSessionStore();
    const engine = new UssdEngine({
      sessions,
      entryResolver: {
        resolve: async () =>
          createLessonSession(
            "user-1",
            { ...lesson, screens: ["Only one screen of lesson text for confirm."] },
            {
              courseTitle: summary.courseTitle,
              currentWeek: 1,
              currentLesson: 1,
              totalLessons: 50,
            }
          ),
      },
      handlers: [new MainMenuUssdHandler(lessons), new LessonUssdHandler(lessons)],
    });

    await engine.handle(inbound());
    const afterConfirm = await engine.handle(inbound({ text: "1" }));
    expect(lessons.confirmRead).toHaveBeenCalledWith("user-1");
    expect(afterConfirm.message).toContain("Lesson confirmed");
    expect(afterConfirm.message).toContain("Read Today's Lesson");
  });

  it("keeps options 3–5 as Available soon; 0 exits", async () => {
    const lessons = createLessonPort();
    const sessions = new MemoryUssdSessionStore();
    const engine = new UssdEngine({
      sessions,
      entryResolver: {
        resolve: async () => createMainMenuSession("user-1", summary),
      },
      handlers: [new MainMenuUssdHandler(lessons), new LessonUssdHandler(lessons)],
    });

    await engine.handle(inbound());
    const soon = await engine.handle(inbound({ text: "3" }));
    expect(soon.message).toContain("Available soon");

    const exit = await engine.handle(inbound({ text: "3*0" }));
    expect(exit.continueSession).toBe(false);
    expect(exit.message).toContain("Goodbye");
  });
});
