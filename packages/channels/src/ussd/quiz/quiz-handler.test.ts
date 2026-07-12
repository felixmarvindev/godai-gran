import { describe, expect, it, vi } from "vitest";
import type { UssdInbound } from "../../index.js";
import { UssdEngine } from "../ussd-engine.js";
import { MemoryUssdSessionStore } from "../ussd-session-store.js";
import { createMainMenuSession, MainMenuUssdHandler } from "../main-menu/main-menu-handler.js";
import type { UssdActiveEnrolmentSummary } from "../enrolment/enrolment-ports.js";
import type { UssdLessonPort } from "../lesson/lesson-ports.js";
import type { UssdQuizPort, UssdQuizReady } from "./quiz-ports.js";
import { QuizUssdHandler } from "./quiz-handler.js";
import { choiceToLabel, formatQuizIntro, formatQuizQuestion } from "./quiz-session.js";

function inbound(overrides: Partial<UssdInbound> = {}): UssdInbound {
  return {
    sessionId: "sess-quiz",
    msisdn: "+254712345678",
    text: "",
    serviceCode: "*384#",
    ...overrides,
  };
}

const summary: UssdActiveEnrolmentSummary = {
  courseTitle: "Commercial Avocado Farming",
  currentWeek: 1,
  currentLesson: 6,
  totalLessons: 50,
};

const questions = [1, 2, 3, 4, 5].map((position) => ({
  position,
  prompt: `Week 1 quiz question ${position} (stub)`,
  options: [
    { label: "A", text: "Option A (stub)" },
    { label: "B", text: "Option B (stub)" },
    { label: "C", text: "Option C (correct stub)" },
  ],
}));

const readyQuiz: UssdQuizReady = {
  weekNumber: 1,
  quizId: "quiz-1",
  courseTitle: "Commercial Avocado Farming",
  attemptsRemaining: 2,
  questions,
};

const lessons: UssdLessonPort = {
  getTodaysLesson: vi.fn().mockResolvedValue(null),
  confirmRead: vi.fn().mockResolvedValue(false),
};

function mockQuizPort(overrides?: Partial<UssdQuizPort>): UssdQuizPort {
  return {
    getQuizForUser: vi.fn().mockResolvedValue({ status: "ready", quiz: readyQuiz }),
    submitAnswers: vi.fn().mockResolvedValue({
      score: 5,
      passed: true,
      attemptsRemaining: 1,
      blocked: false,
      weekAdvanced: true,
      weekNumber: 1,
    }),
    ...overrides,
  };
}

describe("quiz session helpers", () => {
  it("formats intro and question within 182 chars", () => {
    expect(formatQuizIntro(1, 2).length).toBeLessThanOrEqual(182);
    expect(formatQuizQuestion(questions[0]!, 0, 5).length).toBeLessThanOrEqual(182);
  });

  it("maps choice to option label", () => {
    expect(choiceToLabel(questions[0]!, "3")).toBe("C");
    expect(choiceToLabel(questions[0]!, "9")).toBeNull();
  });
});

describe("QuizUssdHandler + MainMenu option 2 (S5-06/S5-07)", () => {
  it("opens quiz from menu, answers 5 questions, shows pass", async () => {
    const quizzes = mockQuizPort();
    const engine = new UssdEngine({
      sessions: new MemoryUssdSessionStore(),
      entryResolver: {
        resolve: async () => createMainMenuSession("user-1", summary, "Jane"),
      },
      handlers: [new MainMenuUssdHandler(lessons, quizzes), new QuizUssdHandler(quizzes)],
    });

    const menu = await engine.handle(inbound());
    expect(menu.message).toContain("Take This Week's Quiz");

    const intro = await engine.handle(inbound({ text: "2" }));
    expect(intro.message).toContain("Week 1 Quiz");
    expect(intro.message).toContain("Attempts left: 2");
    expect(intro.continueSession).toBe(true);

    const q1 = await engine.handle(inbound({ text: "2*1" }));
    expect(q1.message).toContain("Q1/5");

    let text = "2*1";
    for (let i = 0; i < 4; i += 1) {
      text = `${text}*3`;
      await engine.handle(inbound({ text }));
    }
    text = `${text}*3`;
    const result = await engine.handle(inbound({ text }));
    expect(result.message).toContain("Passed");
    expect(quizzes.submitAnswers).toHaveBeenCalledWith("user-1", 1, ["C", "C", "C", "C", "C"]);
  });

  it("shows locked message when quiz not unlocked", async () => {
    const quizzes = mockQuizPort({
      getQuizForUser: vi.fn().mockResolvedValue({
        status: "locked",
        weekNumber: 1,
        deliveredCount: 3,
        needed: 5,
      }),
    });
    const engine = new UssdEngine({
      sessions: new MemoryUssdSessionStore(),
      entryResolver: {
        resolve: async () => createMainMenuSession("user-1", summary),
      },
      handlers: [new MainMenuUssdHandler(lessons, quizzes), new QuizUssdHandler(quizzes)],
    });

    await engine.handle(inbound({ sessionId: "s2" }));
    const locked = await engine.handle(inbound({ sessionId: "s2", text: "2" }));
    expect(locked.message).toContain("quiz locked");
    expect(locked.message).toContain("3/5");
  });

  it("returns to menu from quiz intro on 0", async () => {
    const quizzes = mockQuizPort();
    const engine = new UssdEngine({
      sessions: new MemoryUssdSessionStore(),
      entryResolver: {
        resolve: async () => createMainMenuSession("user-1", summary),
      },
      handlers: [new MainMenuUssdHandler(lessons, quizzes), new QuizUssdHandler(quizzes)],
    });

    await engine.handle(inbound({ sessionId: "s3" }));
    await engine.handle(inbound({ sessionId: "s3", text: "2" }));
    const back = await engine.handle(inbound({ sessionId: "s3", text: "2*0" }));
    expect(back.message).toContain("Read Today's Lesson");
  });
});
