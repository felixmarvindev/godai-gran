import { describe, expect, it, vi } from "vitest";
import type { UssdInbound } from "../../index.js";
import { UssdEngine } from "../ussd-engine.js";
import { MemoryUssdSessionStore } from "../ussd-session-store.js";
import { createMainMenuSession, MainMenuUssdHandler } from "../main-menu/main-menu-handler.js";
import type { UssdActiveEnrolmentSummary } from "../enrolment/enrolment-ports.js";
import type { UssdLessonPort } from "../lesson/lesson-ports.js";
import type { UssdProgressPort, UssdProgressSummary } from "./progress-ports.js";
import { ProgressUssdHandler } from "./progress-handler.js";
import { formatProgressScreen } from "./progress-session.js";

function inbound(overrides: Partial<UssdInbound> = {}): UssdInbound {
  return {
    sessionId: "sess-progress",
    msisdn: "+254712345678",
    text: "",
    serviceCode: "*384#",
    ...overrides,
  };
}

const summary: UssdActiveEnrolmentSummary = {
  courseTitle: "Commercial Avocado Farming",
  currentWeek: 3,
  currentLesson: 13,
  totalLessons: 50,
};

const progress: UssdProgressSummary = {
  courseTitle: "Commercial Avocado Farming",
  currentWeek: 3,
  currentLesson: 13,
  totalLessons: 50,
  lessonsDelivered: 12,
  lessonsConfirmed: 10,
  quizzesPassed: 2,
  quizzesAttempted: 2,
  assignmentsSubmitted: 1,
  avgBestScorePct: 90,
};

const lessons: UssdLessonPort = {
  getTodaysLesson: vi.fn().mockResolvedValue(null),
  confirmRead: vi.fn().mockResolvedValue(false),
};

describe("formatProgressScreen", () => {
  it("stays within 182 chars and shows key metrics", () => {
    const screen = formatProgressScreen(progress);
    expect(screen.length).toBeLessThanOrEqual(182);
    expect(screen).toContain("Wk3");
    expect(screen).toContain("Del 12");
    expect(screen).toContain("Quiz 2");
    expect(screen).toContain("Assign 1");
  });
});

describe("ProgressUssdHandler + MainMenu option 3 (S5-10/S5-11)", () => {
  it("opens My Progress from menu and returns on 0", async () => {
    const progressPort: UssdProgressPort = {
      getProgress: vi.fn().mockResolvedValue({ status: "ok", progress }),
    };
    const engine = new UssdEngine({
      sessions: new MemoryUssdSessionStore(),
      entryResolver: {
        resolve: async () => createMainMenuSession("user-1", summary, "Jane"),
      },
      handlers: [
        new MainMenuUssdHandler(lessons, undefined, progressPort),
        new ProgressUssdHandler(),
      ],
    });

    await engine.handle(inbound());
    const screen = await engine.handle(inbound({ text: "3" }));
    expect(screen.message).toContain("GRAN Progress");
    expect(screen.message).toContain("Del 12 Conf 10");
    expect(progressPort.getProgress).toHaveBeenCalledWith("user-1");

    const back = await engine.handle(inbound({ text: "3*0" }));
    expect(back.message).toContain("Read Today's Lesson");
  });
});
