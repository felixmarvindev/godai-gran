/**
 * WasenderAPI webhook inbound adapter — signature verify + normalize to InboundMessage.
 * @see https://wasenderapi.com/api-docs
 */

import { ValidationError, normalizeMsisdn } from "@godai/platform-kernel";
import {
  createWasender,
  WasenderAPIError,
  WasenderWebhookEventType,
  type FetchImplementation,
  type MessageContent,
  type WasenderWebhookEvent,
  type WebhookRequestAdapter,
} from "wasenderapi";
import type { InboundMessage } from "./inbound-message.js";

export type WasenderWhatsAppAdapterOptions = {
  /** Session API key (optional for webhook-only verify if secret set). */
  apiKey?: string;
  webhookSecret: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  /** Injected for unit tests. */
  handleWebhookEvent?: (request: WebhookRequestAdapter) => Promise<WasenderWebhookEvent>;
};

export class WasenderWhatsAppAdapter {
  private readonly handleWebhookEvent: (
    request: WebhookRequestAdapter
  ) => Promise<WasenderWebhookEvent>;

  constructor(options: WasenderWhatsAppAdapterOptions) {
    if (options.handleWebhookEvent) {
      this.handleWebhookEvent = options.handleWebhookEvent;
      return;
    }
    if (!options.webhookSecret) {
      throw new ValidationError("WASENDER_WEBHOOK_SECRET is required for Wasender inbound");
    }
    const wasender = createWasender(
      options.apiKey,
      undefined,
      options.baseUrl,
      options.fetchImpl as FetchImplementation | undefined,
      undefined,
      options.webhookSecret
    );
    this.handleWebhookEvent = (request) => wasender.handleWebhookEvent(request);
  }

  /**
   * Verify signature + parse inbound personal messages into InboundMessage[].
   * Group / newsletter / status events return [].
   */
  async parseWebhook(
    request: WebhookRequestAdapter,
    correlationId?: string
  ): Promise<InboundMessage[]> {
    let event: WasenderWebhookEvent;
    try {
      event = await this.handleWebhookEvent(request);
    } catch (error) {
      if (error instanceof WasenderAPIError) {
        throw new ValidationError(error.apiMessage || "Invalid Wasender webhook signature");
      }
      throw error;
    }
    return inboundFromWasenderEvent(event, correlationId);
  }
}

export function createWasenderWhatsAppAdapter(
  options: WasenderWhatsAppAdapterOptions
): WasenderWhatsAppAdapter {
  return new WasenderWhatsAppAdapter(options);
}

/** Map a verified Wasender webhook event to normalized inbound messages. */
export function inboundFromWasenderEvent(
  event: WasenderWebhookEvent,
  correlationId?: string
): InboundMessage[] {
  const eventType = (event as { event?: string }).event;
  if (
    eventType !== WasenderWebhookEventType.MessagesReceived &&
    eventType !== WasenderWebhookEventType.MessagesPersonalReceived &&
    eventType !== WasenderWebhookEventType.MessagesUpsert
  ) {
    return [];
  }

  const data = (event as { data?: unknown }).data;
  const entries = Array.isArray(data) ? data : data !== undefined ? [data] : [];
  const messages: InboundMessage[] = [];

  for (const entry of entries) {
    const mapped = mapWasenderMessageEntry(entry, correlationId, eventType);
    if (mapped) {
      messages.push(mapped);
    }
  }

  return messages;
}

export function mapWasenderMessageEntry(
  entry: unknown,
  correlationId?: string,
  eventType?: string
): InboundMessage | null {
  if (typeof entry !== "object" || entry === null) {
    return null;
  }

  const record = entry as {
    key?: {
      id?: string;
      fromMe?: boolean;
      remoteJid?: string;
      participant?: string;
    };
    message?: MessageContent;
    messageTimestamp?: number;
  };

  const key = record.key;
  if (!key?.id || !key.remoteJid) {
    return null;
  }

  // Outbound echoes (fromMe) — skip for keyword handling
  if (key.fromMe === true) {
    return null;
  }

  // Groups: remoteJid ends with @g.us — Phase 1 ignore
  if (key.remoteJid.endsWith("@g.us") || key.remoteJid.includes("@newsletter")) {
    return null;
  }

  const msisdn = jidToMsisdn(key.remoteJid);
  if (!msisdn) {
    return null;
  }

  const text = extractTextFromMessageContent(record.message);
  const media = extractMediaFromMessageContent(record.message);
  let timestamp = new Date();
  if (typeof record.messageTimestamp === "number" && Number.isFinite(record.messageTimestamp)) {
    // Wasender may send seconds or ms
    timestamp = new Date(
      record.messageTimestamp < 1e12 ? record.messageTimestamp * 1000 : record.messageTimestamp
    );
  }

  return {
    providerEventId: `wasender:${key.id}`,
    msisdn,
    channel: "whatsapp",
    text,
    timestamp,
    rawType: eventType ?? "messages.received",
    ...(correlationId !== undefined ? { correlationId } : {}),
    ...(media !== undefined ? { media } : {}),
  };
}

/** Extract plain text from Wasender message content. */
export function extractTextFromMessageContent(message: MessageContent | undefined): string {
  if (!message) {
    return "";
  }
  if (typeof message.conversation === "string" && message.conversation) {
    return message.conversation;
  }
  if (typeof message.messageBody === "string" && message.messageBody) {
    return message.messageBody;
  }
  const extended = message.extendedTextMessage?.text;
  if (typeof extended === "string" && extended) {
    return extended;
  }
  const caption =
    message.imageMessage?.caption ??
    message.videoMessage?.caption ??
    message.documentMessage?.title;
  if (typeof caption === "string" && caption) {
    return caption;
  }
  return "";
}

/** Extract image/audio media metadata from Wasender message content (S10-02). */
export function extractMediaFromMessageContent(
  message: MessageContent | undefined
): InboundMessage["media"] | undefined {
  if (!message) {
    return undefined;
  }
  if (message.imageMessage?.url) {
    return {
      kind: "image",
      url: message.imageMessage.url,
      ...(typeof message.imageMessage.mimetype === "string"
        ? { mimeType: message.imageMessage.mimetype }
        : {}),
      ...(typeof message.imageMessage.caption === "string"
        ? { caption: message.imageMessage.caption }
        : {}),
    };
  }
  if (message.audioMessage?.url) {
    return {
      kind: "audio",
      url: message.audioMessage.url,
      ...(typeof message.audioMessage.mimetype === "string"
        ? { mimeType: message.audioMessage.mimetype }
        : {}),
    };
  }
  return undefined;
}

/**
 * Convert WhatsApp JID to E.164 MSISDN.
 * e.g. 254712345678@s.whatsapp.net → +254712345678
 */
export function jidToMsisdn(jid: string): string | null {
  const local = jid.split("@")[0] ?? "";
  // LID format — cannot map to MSISDN without contact sync
  if (jid.endsWith("@lid") || !/^\d+$/.test(local)) {
    return null;
  }
  try {
    return normalizeMsisdn(local.startsWith("+") ? local : `+${local}`);
  } catch {
    return null;
  }
}

/** Build a minimal Wasender messages.received payload for tests. */
export function sampleWasenderTextWebhook(input: {
  messageId: string;
  fromDigits: string;
  body: string;
  timestamp?: number;
}): Record<string, unknown> {
  return {
    event: WasenderWebhookEventType.MessagesReceived,
    timestamp: input.timestamp ?? 1710000000,
    data: {
      key: {
        id: input.messageId,
        fromMe: false,
        remoteJid: `${input.fromDigits.replace(/\D/g, "")}@s.whatsapp.net`,
      },
      message: {
        conversation: input.body,
      },
      messageTimestamp: input.timestamp ?? 1710000000,
    },
  };
}
