import { describe, expect, it, vi } from "vitest";
import { createWasenderWhatsAppSender, resolveWasenderText } from "./wasender-send.js";

describe("resolveWasenderText", () => {
  it("prefers explicit text", () => {
    expect(
      resolveWasenderText({
        toMsisdn: "+254712345678",
        text: "Hello",
        bodyParameters: ["a", "b"],
      })
    ).toBe("Hello");
  });

  it("falls back to joined bodyParameters", () => {
    expect(
      resolveWasenderText({
        toMsisdn: "+254712345678",
        text: "  ",
        bodyParameters: ["a", "b"],
      })
    ).toBe("a\nb");
  });
});

describe("WasenderWhatsAppSender", () => {
  it("sends free-form text with digits-only to", async () => {
    const sendText = vi.fn().mockResolvedValue({
      response: { success: true, message: "ok", data: { msgId: 42 } },
    });

    const sender = createWasenderWhatsAppSender({
      apiKey: "test-key",
      client: { sendText },
    });

    const result = await sender.send({
      toMsisdn: "+254712345678",
      text: "Week 1 Day 1: Intro\n\nReply 1 when read.",
      templateName: "gran_lesson_delivery_v1",
    });

    expect(result.status).toBe("sent");
    expect(result.providerMessageId).toBe("wasender:42");
    expect(sendText).toHaveBeenCalledWith({
      to: "254712345678",
      text: "Week 1 Day 1: Intro\n\nReply 1 when read.",
    });
  });

  it("throws when text is empty", async () => {
    const sender = createWasenderWhatsAppSender({
      apiKey: "test-key",
      client: { sendText: vi.fn() },
    });

    await expect(sender.send({ toMsisdn: "+254712345678", text: "" })).rejects.toThrow(
      /non-empty text/
    );
  });
});
