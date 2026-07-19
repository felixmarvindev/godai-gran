/**
 * Provider-agnostic WhatsApp outbound port (mirrors SmsAdapter).
 * Wasender: free-form text. Meta: approved templates (templateName required).
 */

export type WhatsAppSendRequest = {
  toMsisdn: string;
  /** Rendered message body (required for session-based providers like Wasender). */
  text: string;
  /** Meta Cloud API template name when using template send. */
  templateName?: string;
  /** Ordered template body parameters for Meta. */
  bodyParameters?: string[];
  languageCode?: string;
  correlationId?: string;
};

export type WhatsAppSendResult = {
  providerMessageId: string;
  status: "sent" | "queued";
};

export interface WhatsAppSender {
  send(request: WhatsAppSendRequest): Promise<WhatsAppSendResult>;
}
