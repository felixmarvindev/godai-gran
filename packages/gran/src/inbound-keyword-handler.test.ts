import { describe, expect, it, vi } from "vitest";
import {
  DEFERRED_REPLY,
  DONE_STUB_REPLY,
  formatQuizKeywordReply,
  HELP_REPLY,
  InboundKeywordHandler,
  STOP_REPLY,
  type QuizKeywordPort,
} from "./inbound-keyword-handler.js";

describe("formatQuizKeywordReply", () => {
  it("includes dial hint when ready", () => {
    expect(
      formatQuizKeywordReply({ status: "ready", weekNumber: 1, attemptsRemaining: 2 })
    ).toContain("*384#");
  });
});

describe("InboundKeywordHandler", () => {
  const users = {
    findByMsisdn: vi.fn(async (msisdn: string) =>
      msisdn === "+254712345678" ? { id: "user-1" } : null
    ),
  };
  const lessonLogs = {
    confirmLatestDeliveredRead: vi.fn(async () => ({ lessonLogId: "log-1" })),
  };
  const enrolments = {
    pauseActive: vi.fn(async () => true),
    resumePaused: vi.fn(async () => true),
  };
  const quizStatus: QuizKeywordPort = {
    getStatus: vi.fn(async () => ({
      status: "ready" as const,
      weekNumber: 1,
      attemptsRemaining: 2,
    })),
  };

  const handler = new InboundKeywordHandler(users, lessonLogs, enrolments, undefined, quizStatus);

  it("confirms read for keyword 1", async () => {
    const result = await handler.handle({ msisdn: "+254712345678", text: "1" });
    expect(result).toMatchObject({
      action: "confirm_read",
      handled: true,
      lessonLogId: "log-1",
    });
    expect(lessonLogs.confirmLatestDeliveredRead).toHaveBeenCalledWith("user-1");
  });

  it("returns HELP reply", async () => {
    const result = await handler.handle({ msisdn: "+254712345678", text: "HELP" });
    expect(result.reply).toBe(HELP_REPLY);
    expect(result.handled).toBe(true);
  });

  it("pauses enrolment on STOP", async () => {
    const result = await handler.handle({ msisdn: "+254712345678", text: "STOP" });
    expect(result.reply).toBe(STOP_REPLY);
    expect(enrolments.pauseActive).toHaveBeenCalledWith("user-1");
  });

  it("stubs DONE", async () => {
    const result = await handler.handle({ msisdn: "+254712345678", text: "DONE" });
    expect(result.reply).toBe(DONE_STUB_REPLY);
  });

  it("QUIZ replies with unlock status and USSD dial hint (S5-08)", async () => {
    const result = await handler.handle({ msisdn: "+254712345678", text: "QUIZ" });
    expect(result.action).toBe("quiz");
    expect(result.handled).toBe(true);
    expect(result.reply).toContain("Week 1 quiz unlocked");
    expect(result.reply).toContain("*384#");
    expect(quizStatus.getStatus).toHaveBeenCalledWith("user-1");
  });

  it("QUIZ locked status when under 5 lessons", async () => {
    const lockedPort: QuizKeywordPort = {
      getStatus: vi.fn(async () => ({
        status: "locked" as const,
        weekNumber: 1,
        deliveredCount: 3,
        needed: 5,
      })),
    };
    const lockedHandler = new InboundKeywordHandler(
      users,
      lessonLogs,
      enrolments,
      undefined,
      lockedPort
    );
    const result = await lockedHandler.handle({ msisdn: "+254712345678", text: "quiz" });
    expect(result.reply).toContain("quiz locked");
    expect(result.reply).toContain("3/5");
  });

  it("defers PROGRESS", async () => {
    const result = await handler.handle({ msisdn: "+254712345678", text: "PROGRESS" });
    expect(result.reply).toBe(DEFERRED_REPLY);
  });

  it("no-ops confirm when user missing", async () => {
    const result = await handler.handle({ msisdn: "+254700000000", text: "1" });
    expect(result.handled).toBe(false);
  });
});
