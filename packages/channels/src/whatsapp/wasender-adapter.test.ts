import { describe, expect, it, vi } from "vitest";
import { WasenderWebhookEventType } from "wasenderapi";
import {
  createWasenderWhatsAppAdapter,
  extractTextFromMessageContent,
  inboundFromWasenderEvent,
  jidToMsisdn,
  sampleWasenderTextWebhook,
} from "./wasender-adapter.js";

describe("jidToMsisdn", () => {
  it("maps @s.whatsapp.net jid to E.164", () => {
    expect(jidToMsisdn("254712345678@s.whatsapp.net")).toBe("+254712345678");
  });

  it("returns null for lid or group jids", () => {
    expect(jidToMsisdn("123456@lid")).toBeNull();
    expect(jidToMsisdn("120363@g.us")).toBeNull();
  });
});

describe("extractTextFromMessageContent", () => {
  it("reads conversation and extendedText", () => {
    expect(extractTextFromMessageContent({ conversation: "1" })).toBe("1");
    expect(extractTextFromMessageContent({ extendedTextMessage: { text: "PROGRESS" } })).toBe(
      "PROGRESS"
    );
  });
});

describe("inboundFromWasenderEvent", () => {
  it("maps messages.received text to InboundMessage", () => {
    const payload = sampleWasenderTextWebhook({
      messageId: "ABC123",
      fromDigits: "254712345678",
      body: "1",
    });
    const messages = inboundFromWasenderEvent(
      payload as unknown as Parameters<typeof inboundFromWasenderEvent>[0],
      "corr-1"
    );
    expect(messages).toHaveLength(1);
    expect(messages[0]?.msisdn).toBe("+254712345678");
    expect(messages[0]?.text).toBe("1");
    expect(messages[0]?.providerEventId).toBe("wasender:ABC123");
    expect(messages[0]?.correlationId).toBe("corr-1");
  });

  it("skips fromMe and group messages", () => {
    const fromMe = {
      event: WasenderWebhookEventType.MessagesReceived,
      data: {
        key: { id: "x", fromMe: true, remoteJid: "254712345678@s.whatsapp.net" },
        message: { conversation: "hi" },
      },
    };
    expect(inboundFromWasenderEvent(fromMe as never)).toEqual([]);

    const group = {
      event: WasenderWebhookEventType.MessagesReceived,
      data: {
        key: { id: "y", fromMe: false, remoteJid: "120363@g.us" },
        message: { conversation: "hi" },
      },
    };
    expect(inboundFromWasenderEvent(group as never)).toEqual([]);
  });

  it("ignores session.status events", () => {
    const status = {
      event: WasenderWebhookEventType.SessionStatus,
      data: { status: "connected" },
    };
    expect(inboundFromWasenderEvent(status as never)).toEqual([]);
  });
});

describe("WasenderWhatsAppAdapter.parseWebhook", () => {
  it("delegates to handleWebhookEvent then maps inbound", async () => {
    const payload = sampleWasenderTextWebhook({
      messageId: "W1",
      fromDigits: "254700000001",
      body: "HELP",
    });
    const handleWebhookEvent = vi.fn().mockResolvedValue(payload);
    const adapter = createWasenderWhatsAppAdapter({
      webhookSecret: "secret",
      handleWebhookEvent,
    });

    const messages = await adapter.parseWebhook(
      {
        getHeader: () => "sig",
        getRawBody: () => JSON.stringify(payload),
      },
      "c1"
    );

    expect(handleWebhookEvent).toHaveBeenCalled();
    expect(messages).toHaveLength(1);
    expect(messages[0]?.text).toBe("HELP");
  });
});
