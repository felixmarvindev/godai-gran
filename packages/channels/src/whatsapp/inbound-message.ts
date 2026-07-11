/** Normalized inbound WhatsApp message (provider-agnostic). */
export interface InboundMessage {
  providerEventId: string;
  msisdn: string;
  channel: "whatsapp";
  text: string;
  timestamp: Date;
  rawType?: string;
  correlationId?: string;
}

/** Canonical `channel_providers.id` for Meta Cloud API (Phase 1 default). */
export const META_WHATSAPP_PROVIDER_ID = "meta_whatsapp_primary";
