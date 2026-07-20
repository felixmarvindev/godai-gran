import { describe, expect, it, vi } from "vitest";
import {
  DONE_REPLY,
  formatCertKeywordReply,
  formatQuizKeywordReply,
  HELP_REPLY,
  InboundKeywordHandler,
  STOP_REPLY,
  type AssignmentDonePort,
  type CertKeywordPort,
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
    confirmLatestDeliveredRead: vi.fn(async () => ({
      lessonLogId: "log-1",
      lessonId: "lesson-1",
    })),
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
  const assignments: AssignmentDonePort = {
    markDone: vi.fn(async () => ({
      status: "submitted" as const,
      weekNumber: 1,
      alreadySubmitted: false,
    })),
  };
  const certStatus: CertKeywordPort = {
    getStatus: vi.fn(async () => ({
      status: "issued" as const,
      certificateCode: "GRAN-AVO-ABC12345",
      courseTitle: "Avocado Farming",
    })),
  };

  const handler = new InboundKeywordHandler(
    users,
    lessonLogs,
    enrolments,
    undefined,
    quizStatus,
    undefined,
    assignments,
    certStatus
  );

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

  it("DONE marks assignment submitted (S5-12)", async () => {
    const result = await handler.handle({ msisdn: "+254712345678", text: "DONE" });
    expect(result.action).toBe("submit_assignment");
    expect(result.handled).toBe(true);
    expect(result.reply).toContain("Week 1 assignment received");
    expect(assignments.markDone).toHaveBeenCalledWith("user-1");
  });

  it("DONE without port falls back to generic ack", async () => {
    const bare = new InboundKeywordHandler(users, lessonLogs, enrolments);
    const result = await bare.handle({ msisdn: "+254712345678", text: "DONE" });
    expect(result.reply).toBe(DONE_REPLY);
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

  it("returns CERT status with dial hint (S6-09)", async () => {
    const result = await handler.handle({ msisdn: "+254712345678", text: "CERT" });
    expect(result.reply).toContain("GRAN-AVO-ABC12345");
    expect(result.reply).toContain("*384#");
    expect(result.handled).toBe(true);
  });

  it("formats eligible CERT reply", () => {
    expect(formatCertKeywordReply({ status: "eligible" })).toContain("eligible");
    expect(formatCertKeywordReply({ status: "not_yet" })).toContain("Not eligible yet");
  });

  it("no-ops confirm when user missing", async () => {
    const result = await handler.handle({ msisdn: "+254700000000", text: "1" });
    expect(result.handled).toBe(false);
  });

  it("delegates unknown free-form text to Tutor when port replies (S10-06)", async () => {
    const tutor = {
      tryAnswer: vi.fn(async () => ({ reply: "Plant 8–10 metres apart." })),
    };
    const withTutor = new InboundKeywordHandler(
      users,
      lessonLogs,
      enrolments,
      undefined,
      quizStatus,
      undefined,
      assignments,
      certStatus,
      tutor
    );
    const result = await withTutor.handle({
      msisdn: "+254712345678",
      text: "How far should I plant avocado trees?",
    });
    expect(result).toMatchObject({
      action: "tutor",
      handled: true,
      reply: "Plant 8–10 metres apart.",
    });
    expect(tutor.tryAnswer).toHaveBeenCalledWith(
      "+254712345678",
      "How far should I plant avocado trees?"
    );
  });

  it("leaves unknown unhandled when Tutor skips", async () => {
    const tutor = { tryAnswer: vi.fn(async () => null) };
    const withTutor = new InboundKeywordHandler(
      users,
      lessonLogs,
      enrolments,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      tutor
    );
    const result = await withTutor.handle({
      msisdn: "+254712345678",
      text: "random chatter",
    });
    expect(result).toMatchObject({ action: "unknown", handled: false, reply: null });
  });
});
