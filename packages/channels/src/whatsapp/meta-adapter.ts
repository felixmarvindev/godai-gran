import { createHmac, timingSafeEqual } from "node:crypto";
import { ValidationError, normalizeMsisdn } from "@godai/platform-kernel";
import type { InboundMessage } from "./inbound-message.js";

export interface MetaWhatsAppAdapterOptions {
  verifyToken: string;
  appSecret?: string;
}

export interface MetaWebhookVerifyResult {
  ok: true;
  challenge: string;
}

/**
 * Meta Cloud API WhatsApp webhook adapter — verify hub challenge + parse inbound text.
 * Outbound send is out of scope for S3-11.
 */
export class MetaWhatsAppAdapter {
  private readonly verifyToken: string;
  private readonly appSecret: string | undefined;

  constructor(options: MetaWhatsAppAdapterOptions) {
    this.verifyToken = options.verifyToken;
    this.appSecret = options.appSecret;
  }

  /**
   * Meta subscription verification (GET hub.mode / hub.verify_token / hub.challenge).
   * @throws ValidationError when mode/token invalid
   */
  verifyWebhook(
    mode: string | undefined,
    token: string | undefined,
    challenge: string | undefined
  ): string {
    if (mode !== "subscribe") {
      throw new ValidationError("Invalid hub.mode; expected subscribe");
    }
    if (!token || token !== this.verifyToken) {
      throw new ValidationError("Invalid hub.verify_token");
    }
    if (challenge === undefined || challenge === "") {
      throw new ValidationError("Missing hub.challenge");
    }
    return challenge;
  }

  /**
   * Verify `X-Hub-Signature-256` when `appSecret` is configured.
   * Skips when secret is unset (local/dev without Meta App Secret).
   */
  verifySignature(rawBody: Buffer | string, signatureHeader: string | undefined): void {
    if (!this.appSecret) {
      return;
    }
    if (!signatureHeader?.startsWith("sha256=")) {
      throw new ValidationError("Missing or invalid X-Hub-Signature-256");
    }
    const expectedHex = signatureHeader.slice("sha256=".length);
    const digest = createHmac("sha256", this.appSecret).update(rawBody).digest("hex");
    const expected = Buffer.from(expectedHex, "utf8");
    const actual = Buffer.from(digest, "utf8");
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      throw new ValidationError("Invalid X-Hub-Signature-256");
    }
  }

  /**
   * Extract inbound text messages from a Meta webhook payload.
   * Status-only / empty payloads return []. Invalid top-level shape throws.
   */
  parseInbound(raw: unknown, correlationId?: string): InboundMessage[] {
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      throw new ValidationError("Invalid Meta webhook payload: expected object");
    }

    const root = raw as Record<string, unknown>;
    if (root.object !== undefined && root.object !== "whatsapp_business_account") {
      throw new ValidationError("Invalid Meta webhook object; expected whatsapp_business_account");
    }

    const entry = root.entry;
    if (!Array.isArray(entry)) {
      return [];
    }

    const messages: InboundMessage[] = [];

    for (const entryItem of entry) {
      if (typeof entryItem !== "object" || entryItem === null) continue;
      const changes = (entryItem as Record<string, unknown>).changes;
      if (!Array.isArray(changes)) continue;

      for (const change of changes) {
        if (typeof change !== "object" || change === null) continue;
        const value = (change as Record<string, unknown>).value;
        if (typeof value !== "object" || value === null) continue;

        const valueObj = value as Record<string, unknown>;
        const rawMessages = valueObj.messages;
        if (!Array.isArray(rawMessages)) continue;

        for (const msg of rawMessages) {
          const parsed = parseMetaMessage(msg, correlationId);
          if (parsed) {
            messages.push(parsed);
          }
        }
      }
    }

    return messages;
  }
}

function parseMetaMessage(msg: unknown, correlationId?: string): InboundMessage | null {
  if (typeof msg !== "object" || msg === null) {
    return null;
  }

  const record = msg as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id : undefined;
  const from = typeof record.from === "string" ? record.from : undefined;
  const type = typeof record.type === "string" ? record.type : undefined;
  const timestampRaw = record.timestamp;

  if (!id || !from) {
    return null;
  }

  let text = "";
  let media: InboundMessage["media"];
  if (type === "text") {
    const textObj = record.text;
    if (typeof textObj === "object" && textObj !== null) {
      const body = (textObj as Record<string, unknown>).body;
      text = typeof body === "string" ? body : "";
    }
  } else if (type === "button") {
    const button = record.button;
    if (typeof button === "object" && button !== null) {
      const body = (button as Record<string, unknown>).text;
      text = typeof body === "string" ? body : "";
    }
  } else if (type === "interactive") {
    text = extractInteractiveText(record.interactive);
  } else if (type === "image" || type === "audio") {
    const mediaObj = record[type];
    if (typeof mediaObj === "object" && mediaObj !== null) {
      const m = mediaObj as Record<string, unknown>;
      const mediaId = typeof m.id === "string" ? m.id : undefined;
      const mimeType = typeof m.mime_type === "string" ? m.mime_type : undefined;
      const caption = typeof m.caption === "string" ? m.caption : undefined;
      if (mediaId) {
        media = {
          kind: type,
          providerMediaId: mediaId,
          ...(mimeType !== undefined ? { mimeType } : {}),
          ...(caption !== undefined ? { caption } : {}),
        };
        text = caption ?? "";
      }
    }
  } else {
    // Other non-text types — still record idempotency key with empty text
    text = "";
  }

  let timestamp = new Date();
  if (typeof timestampRaw === "string" || typeof timestampRaw === "number") {
    const seconds = Number(timestampRaw);
    if (Number.isFinite(seconds)) {
      timestamp = new Date(seconds * 1000);
    }
  }

  return {
    providerEventId: id,
    msisdn: normalizeMsisdn(from),
    channel: "whatsapp",
    text,
    timestamp,
    ...(type !== undefined ? { rawType: type } : {}),
    ...(correlationId !== undefined ? { correlationId } : {}),
    ...(media !== undefined ? { media } : {}),
  };
}

function extractInteractiveText(interactive: unknown): string {
  if (typeof interactive !== "object" || interactive === null) {
    return "";
  }
  const obj = interactive as Record<string, unknown>;
  const buttonReply = obj.button_reply;
  if (typeof buttonReply === "object" && buttonReply !== null) {
    const title = (buttonReply as Record<string, unknown>).title;
    if (typeof title === "string") return title;
  }
  const listReply = obj.list_reply;
  if (typeof listReply === "object" && listReply !== null) {
    const title = (listReply as Record<string, unknown>).title;
    if (typeof title === "string") return title;
  }
  return "";
}

export function createMetaWhatsAppAdapter(
  options: MetaWhatsAppAdapterOptions
): MetaWhatsAppAdapter {
  return new MetaWhatsAppAdapter(options);
}

/** Build a minimal Meta text-message webhook body for tests. */
export function sampleMetaTextWebhook(input: {
  wamid: string;
  from: string;
  body: string;
  timestamp?: string;
}): Record<string, unknown> {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "WABA_TEST",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: {
                display_phone_number: "15550000000",
                phone_number_id: "PHONE_ID",
              },
              contacts: [{ wa_id: input.from, profile: { name: "Test" } }],
              messages: [
                {
                  from: input.from,
                  id: input.wamid,
                  timestamp: input.timestamp ?? "1710000000",
                  type: "text",
                  text: { body: input.body },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

/** Build a minimal Meta image/audio webhook body for tests (S10-02). */
export function sampleMetaMediaWebhook(input: {
  wamid: string;
  from: string;
  type: "image" | "audio";
  mediaId: string;
  mimeType?: string;
  caption?: string;
  timestamp?: string;
}): Record<string, unknown> {
  const mediaPayload: Record<string, unknown> = {
    id: input.mediaId,
    mime_type: input.mimeType ?? (input.type === "image" ? "image/jpeg" : "audio/ogg"),
  };
  if (input.caption !== undefined) {
    mediaPayload.caption = input.caption;
  }
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "WABA_TEST",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: {
                display_phone_number: "15550000000",
                phone_number_id: "PHONE_ID",
              },
              contacts: [{ wa_id: input.from, profile: { name: "Test" } }],
              messages: [
                {
                  from: input.from,
                  id: input.wamid,
                  timestamp: input.timestamp ?? "1710000000",
                  type: input.type,
                  [input.type]: mediaPayload,
                },
              ],
            },
          },
        ],
      },
    ],
  };
}
