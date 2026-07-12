import type { SmsAdapter, SmsSendRequest, SmsSendResult } from "./sms-adapter.js";

export interface VasproSmsAdapterOptions {
  apiKey: string;
  /** Default https://api.vaspro.co.ke */
  baseUrl?: string;
  /** Sender ID / shortCode (max 11 chars) */
  senderId?: string;
  /** Optional DLR callback */
  callbackUrl?: string;
  /** Injected for tests */
  fetchImpl?: typeof fetch;
}

/**
 * VasPro transactional SMS — POST /v3/BulkSMS/api/create
 * @see https://developers.vaspro.co/docs.html
 */
export class VasproSmsAdapter implements SmsAdapter {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly senderId: string;
  private readonly callbackUrl: string | undefined;
  private readonly fetchImpl: typeof fetch;

  constructor(options: VasproSmsAdapterOptions) {
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? "https://api.vaspro.co.ke").replace(/\/$/, "");
    this.senderId = options.senderId ?? "GRAN";
    this.callbackUrl = options.callbackUrl;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async send(request: SmsSendRequest): Promise<SmsSendResult> {
    const recipient = toVasproRecipient(request.toMsisdn);
    const payload: Record<string, unknown> = {
      apiKey: this.apiKey,
      shortCode: request.senderId ?? this.senderId,
      recipient,
      enqueue: 1,
      message: request.body,
    };
    if (this.callbackUrl) {
      payload.callbackURL = this.callbackUrl;
    }

    const response = await this.fetchImpl(`${this.baseUrl}/v3/BulkSMS/api/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });

    const text = await response.text();
    let parsed: unknown;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = { raw: text };
    }

    if (!response.ok) {
      throw new Error(`VasPro SMS failed HTTP ${response.status}: ${text.slice(0, 200)}`);
    }

    const providerMessageId = extractProviderId(parsed) ?? request.uniqueId;
    return { providerMessageId, status: "queued" };
  }
}

/** Convert E.164 +2547XXXXXXXX → 07XXXXXXXX for VasPro. */
export function toVasproRecipient(msisdn: string): string {
  const trimmed = msisdn.trim().replace(/\s/g, "");
  if (/^\+254([17]\d{8})$/.test(trimmed)) {
    return `0${trimmed.slice(4)}`;
  }
  if (/^254([17]\d{8})$/.test(trimmed)) {
    return `0${trimmed.slice(3)}`;
  }
  return trimmed;
}

function extractProviderId(parsed: unknown): string | undefined {
  if (typeof parsed !== "object" || parsed === null) return undefined;
  const obj = parsed as Record<string, unknown>;
  for (const key of ["messageId", "message_id", "id", "uniqueId", "requestId"]) {
    const value = obj[key];
    if (typeof value === "string" && value.length > 0) return value;
  }
  if (typeof obj.data === "object" && obj.data !== null) {
    return extractProviderId(obj.data);
  }
  return undefined;
}

export function createVasproSmsAdapter(options: VasproSmsAdapterOptions): VasproSmsAdapter {
  return new VasproSmsAdapter(options);
}
