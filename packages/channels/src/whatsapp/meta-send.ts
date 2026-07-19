/**
 * Meta Cloud API — outbound template messages (S4-08).
 * Spec: https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-message-templates
 */

import type { WhatsAppSendRequest, WhatsAppSendResult, WhatsAppSender } from "./whatsapp-sender.js";

export type MetaTemplateSendInput = {
  /** Digits only or E.164; adapter normalizes to country code without +. */
  toMsisdn: string;
  templateName: string;
  languageCode?: string;
  /** Ordered body parameters → {{1}}, {{2}}, … */
  bodyParameters: string[];
};

export type MetaTemplateSendResult = {
  providerMessageId: string;
  status: "sent";
};

export type MetaWhatsAppSenderOptions = {
  accessToken: string;
  phoneNumberId: string;
  /** Default v21.0 */
  graphApiVersion?: string;
  fetchImpl?: typeof fetch;
};

export class MetaWhatsAppSender implements WhatsAppSender {
  private readonly accessToken: string;
  private readonly phoneNumberId: string;
  private readonly graphApiVersion: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: MetaWhatsAppSenderOptions) {
    this.accessToken = options.accessToken;
    this.phoneNumberId = options.phoneNumberId;
    this.graphApiVersion = options.graphApiVersion ?? "v21.0";
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  /**
   * Provider-agnostic send — Meta requires an approved template name.
   */
  async send(request: WhatsAppSendRequest): Promise<WhatsAppSendResult> {
    if (!request.templateName) {
      throw new Error(
        "Meta WhatsApp requires templateName; free-form text is not supported outside the session window"
      );
    }
    return this.sendTemplate({
      toMsisdn: request.toMsisdn,
      templateName: request.templateName,
      languageCode: request.languageCode,
      bodyParameters: request.bodyParameters ?? [request.text],
    });
  }

  async sendTemplate(input: MetaTemplateSendInput): Promise<MetaTemplateSendResult> {
    const to = normalizeWhatsAppTo(input.toMsisdn);
    const url = `https://graph.facebook.com/${this.graphApiVersion}/${this.phoneNumberId}/messages`;

    const body = {
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name: input.templateName,
        language: { code: input.languageCode ?? "en" },
        components: [
          {
            type: "body",
            parameters: input.bodyParameters.map((text) => ({
              type: "text",
              text,
            })),
          },
        ],
      },
    };

    const response = await this.fetchImpl(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const rawText = await response.text();
    let parsed: unknown;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      const errMsg = extractMetaError(parsed) ?? rawText.slice(0, 200) ?? `HTTP ${response.status}`;
      throw new Error(`Meta WhatsApp send failed: ${errMsg}`);
    }

    const providerMessageId = extractMessageId(parsed) ?? `meta:${Date.now()}`;
    return { providerMessageId, status: "sent" };
  }
}

export function createMetaWhatsAppSender(options: MetaWhatsAppSenderOptions): MetaWhatsAppSender {
  return new MetaWhatsAppSender(options);
}

export function normalizeWhatsAppTo(msisdn: string): string {
  const digits = msisdn.replace(/\D/g, "");
  if (!digits) {
    throw new Error("Invalid MSISDN for WhatsApp send");
  }
  return digits;
}

function extractMessageId(parsed: unknown): string | null {
  if (typeof parsed !== "object" || parsed === null) return null;
  const messages = (parsed as { messages?: unknown }).messages;
  if (!Array.isArray(messages) || messages.length === 0) return null;
  const first = messages[0];
  if (typeof first !== "object" || first === null) return null;
  const id = (first as { id?: unknown }).id;
  return typeof id === "string" ? id : null;
}

function extractMetaError(parsed: unknown): string | null {
  if (typeof parsed !== "object" || parsed === null) return null;
  const error = (parsed as { error?: unknown }).error;
  if (typeof error !== "object" || error === null) return null;
  const message = (error as { message?: unknown }).message;
  return typeof message === "string" ? message : null;
}
