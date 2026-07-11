import { createHmac } from "node:crypto";
import { ValidationError } from "@godai/platform-kernel";
import { describe, expect, it } from "vitest";
import {
  MetaWhatsAppAdapter,
  createMetaWhatsAppAdapter,
  sampleMetaTextWebhook,
} from "./meta-adapter.js";

describe("MetaWhatsAppAdapter.verifyWebhook", () => {
  const adapter = createMetaWhatsAppAdapter({ verifyToken: "test-verify" });

  it("returns challenge when mode and token match", () => {
    expect(adapter.verifyWebhook("subscribe", "test-verify", "12345")).toBe("12345");
  });

  it("rejects bad token", () => {
    expect(() => adapter.verifyWebhook("subscribe", "wrong", "1")).toThrow(ValidationError);
  });

  it("rejects non-subscribe mode", () => {
    expect(() => adapter.verifyWebhook("unsubscribe", "test-verify", "1")).toThrow(ValidationError);
  });
});

describe("MetaWhatsAppAdapter.verifySignature", () => {
  it("skips when app secret unset", () => {
    const adapter = createMetaWhatsAppAdapter({ verifyToken: "t" });
    expect(() => adapter.verifySignature("{}", undefined)).not.toThrow();
  });

  it("accepts valid sha256 signature", () => {
    const secret = "app-secret";
    const body = '{"object":"whatsapp_business_account"}';
    const sig = createHmac("sha256", secret).update(body).digest("hex");
    const adapter = createMetaWhatsAppAdapter({ verifyToken: "t", appSecret: secret });
    expect(() => adapter.verifySignature(body, `sha256=${sig}`)).not.toThrow();
  });

  it("rejects invalid signature", () => {
    const adapter = createMetaWhatsAppAdapter({ verifyToken: "t", appSecret: "secret" });
    expect(() => adapter.verifySignature("{}", "sha256=deadbeef")).toThrow(ValidationError);
  });
});

describe("MetaWhatsAppAdapter.parseInbound", () => {
  const adapter = new MetaWhatsAppAdapter({ verifyToken: "t" });

  it("parses text message to InboundMessage", () => {
    const messages = adapter.parseInbound(
      sampleMetaTextWebhook({
        wamid: "wamid.ABC",
        from: "254712345678",
        body: "1",
      }),
      "corr-1"
    );

    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({
      providerEventId: "wamid.ABC",
      msisdn: "+254712345678",
      channel: "whatsapp",
      text: "1",
      rawType: "text",
      correlationId: "corr-1",
    });
  });

  it("returns empty array for statuses-only payload", () => {
    const messages = adapter.parseInbound({
      object: "whatsapp_business_account",
      entry: [
        {
          id: "WABA",
          changes: [
            {
              field: "messages",
              value: {
                statuses: [{ id: "wamid.X", status: "delivered" }],
              },
            },
          ],
        },
      ],
    });
    expect(messages).toEqual([]);
  });

  it("throws on wrong object type", () => {
    expect(() => adapter.parseInbound({ object: "page" })).toThrow(ValidationError);
  });
});
