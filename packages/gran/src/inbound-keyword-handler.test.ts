import { describe, expect, it, vi } from "vitest";
import {
  DEFERRED_REPLY,
  DONE_STUB_REPLY,
  HELP_REPLY,
  InboundKeywordHandler,
  STOP_REPLY,
} from "./inbound-keyword-handler.js";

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

  const handler = new InboundKeywordHandler(users, lessonLogs, enrolments);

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

  it("defers QUIZ", async () => {
    const result = await handler.handle({ msisdn: "+254712345678", text: "QUIZ" });
    expect(result.reply).toBe(DEFERRED_REPLY);
  });

  it("no-ops confirm when user missing", async () => {
    const result = await handler.handle({ msisdn: "+254700000000", text: "1" });
    expect(result.handled).toBe(false);
  });
});
