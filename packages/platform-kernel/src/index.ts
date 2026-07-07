export type Channel = "ussd" | "whatsapp" | "sms";

export interface CorrelationContext {
  correlationId: string;
}
