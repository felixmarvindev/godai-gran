import { describe, expect, it, vi } from "vitest";
import { createMetaWhatsAppSender, normalizeWhatsAppTo } from "./meta-send.js";

describe("normalizeWhatsAppTo", () => {
  it("strips + and non-digits", () => {
    expect(normalizeWhatsAppTo("+254712345678")).toBe("254712345678");
  });
});

describe("MetaWhatsAppSender.sendTemplate", () => {
  it("POSTs template payload to Graph API", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ messages: [{ id: "wamid.TEST" }] }),
    });

    const sender = createMetaWhatsAppSender({
      accessToken: "token",
      phoneNumberId: "PHONE123",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const result = await sender.sendTemplate({
      toMsisdn: "+254712345678",
      templateName: "gran_lesson_delivery_v1",
      bodyParameters: ["Jane", "Week 1 Day 1", "Intro", "Plant seedlings."],
    });

    expect(result.providerMessageId).toBe("wamid.TEST");
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://graph.facebook.com/v21.0/PHONE123/messages",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer token",
        }),
      })
    );

    const callArgs = fetchImpl.mock.calls[0] as [string, { body: string }];
    const sentBody = JSON.parse(callArgs[1].body) as {
      template: { name: string; components: Array<{ parameters: unknown[] }> };
      to: string;
    };
    expect(sentBody.template.name).toBe("gran_lesson_delivery_v1");
    expect(sentBody.template.components[0]?.parameters).toHaveLength(4);
    expect(sentBody.to).toBe("254712345678");
  });

  it("throws with Meta error message on failure", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => JSON.stringify({ error: { message: "Template name does not exist" } }),
    });

    const sender = createMetaWhatsAppSender({
      accessToken: "token",
      phoneNumberId: "PHONE123",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(
      sender.sendTemplate({
        toMsisdn: "+254712345678",
        templateName: "gran_lesson_delivery_v1",
        bodyParameters: ["a", "b", "c", "d"],
      })
    ).rejects.toThrow(/Template name does not exist/);
  });
});
