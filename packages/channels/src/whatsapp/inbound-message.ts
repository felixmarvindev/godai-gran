/** Inbound image/audio attached to a WhatsApp message (S10-02). */
export type InboundMediaKind = "image" | "audio";

export type InboundMedia = {
  kind: InboundMediaKind;
  /** Meta Cloud API media id (resolved via Graph). */
  providerMediaId?: string;
  /** Direct download URL when the provider supplies one (Wasender). */
  url?: string;
  mimeType?: string;
  caption?: string;
};

/** Normalized inbound WhatsApp message (provider-agnostic). */
export interface InboundMessage {
  providerEventId: string;
  msisdn: string;
  channel: "whatsapp";
  text: string;
  timestamp: Date;
  rawType?: string;
  correlationId?: string;
  /** Present when the message carries image or audio (S10-02). */
  media?: InboundMedia;
}

/** Canonical `channel_providers.id` for Meta Cloud API. */
export const META_WHATSAPP_PROVIDER_ID = "meta_whatsapp_primary";

/** Canonical `channel_providers.id` for WasenderAPI (Phase 1 default). */
export const WASENDER_WHATSAPP_PROVIDER_ID = "wasender_whatsapp_primary";
