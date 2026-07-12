/** Provider-agnostic SMS send (Phase 1: VasPro). */
export interface SmsSendRequest {
  toMsisdn: string;
  body: string;
  /** Client unique id for provider idempotency / tracing */
  uniqueId: string;
  senderId?: string;
}

export interface SmsSendResult {
  providerMessageId: string;
  status: "queued" | "sent" | "failed";
}

export interface SmsAdapter {
  send(request: SmsSendRequest): Promise<SmsSendResult>;
}

/** Canonical channel_providers.id for VasPro SMS */
export const VASPRO_SMS_PROVIDER_ID = "vaspro_sms";
