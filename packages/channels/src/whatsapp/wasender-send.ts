/**
 * WasenderAPI — outbound free-form WhatsApp text (session-linked).
 * @see https://wasenderapi.com/api-docs
 */

import { createWasender, type FetchImplementation } from "wasenderapi";
import type { WhatsAppSendRequest, WhatsAppSendResult, WhatsAppSender } from "./whatsapp-sender.js";
import { normalizeWhatsAppTo } from "./meta-send.js";

/** Minimal client surface for tests (SDK `sendText`). */
export type WasenderSendClient = {
  sendText(payload: { to: string; text: string }): Promise<{
    response: { success: true; message: string };
  }>;
};

export type WasenderWhatsAppSenderOptions = {
  apiKey: string;
  /** Default https://www.wasenderapi.com */
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  /** Injected for unit tests. */
  client?: WasenderSendClient;
};

export class WasenderWhatsAppSender implements WhatsAppSender {
  private readonly client: WasenderSendClient;

  constructor(client: WasenderSendClient) {
    this.client = client;
  }

  async send(request: WhatsAppSendRequest): Promise<WhatsAppSendResult> {
    const text = resolveWasenderText(request);
    if (!text.trim()) {
      throw new Error("Wasender WhatsApp send requires non-empty text");
    }

    const to = normalizeWhatsAppTo(request.toMsisdn);
    const result = await this.client.sendText({ to, text });
    const providerMessageId = extractWasenderMessageId(result) ?? `wasender:${to}:${Date.now()}`;
    return { providerMessageId, status: "sent" };
  }
}

export function createWasenderWhatsAppSender(
  options: WasenderWhatsAppSenderOptions
): WasenderWhatsAppSender {
  if (options.client) {
    return new WasenderWhatsAppSender(options.client);
  }

  const wasender = createWasender(
    options.apiKey,
    undefined,
    options.baseUrl,
    options.fetchImpl as FetchImplementation | undefined,
    { enabled: true, maxRetries: 2 }
  );

  return new WasenderWhatsAppSender({
    sendText: (payload) => wasender.sendText(payload),
  });
}

/** Prefer explicit text; fall back to joined template body parameters. */
export function resolveWasenderText(request: WhatsAppSendRequest): string {
  if (request.text.trim()) {
    return request.text;
  }
  if (request.bodyParameters && request.bodyParameters.length > 0) {
    return request.bodyParameters.join("\n");
  }
  return "";
}

function extractWasenderMessageId(result: unknown): string | null {
  if (typeof result !== "object" || result === null) return null;
  const response = (result as { response?: unknown }).response;
  if (typeof response !== "object" || response === null) return null;
  const data = (response as { data?: unknown }).data;
  if (typeof data === "object" && data !== null) {
    const id = (data as { msgId?: unknown; id?: unknown }).msgId ?? (data as { id?: unknown }).id;
    if (typeof id === "string" || typeof id === "number") {
      return `wasender:${id}`;
    }
  }
  const message = (response as { message?: unknown }).message;
  return typeof message === "string" && message.length > 0
    ? `wasender:${message.slice(0, 40)}`
    : null;
}
