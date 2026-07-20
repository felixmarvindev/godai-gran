/**
 * Inbound media validation + virus scan port (S10-02).
 */

export const DEFAULT_ALLOWED_MEDIA_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "audio/ogg",
  "audio/mpeg",
  "audio/mp4",
  "audio/aac",
  "audio/amr",
] as const;

/** Default 16 MiB — within Meta WhatsApp inbound limits for images/audio. */
export const DEFAULT_MEDIA_MAX_BYTES = 16 * 1024 * 1024;

export type MediaValidationInput = {
  mimeType: string;
  byteSize: number;
  maxBytes?: number;
  allowedMimeTypes?: readonly string[];
};

export type MediaValidationResult =
  { ok: true } | { ok: false; reason: "mime_not_allowed" | "too_large" };

export function validateMediaBytes(input: MediaValidationInput): MediaValidationResult {
  const maxBytes = input.maxBytes ?? DEFAULT_MEDIA_MAX_BYTES;
  const allowed = input.allowedMimeTypes ?? DEFAULT_ALLOWED_MEDIA_MIME_TYPES;
  const mime = input.mimeType.split(";")[0]?.trim().toLowerCase() ?? "";

  if (!allowed.includes(mime)) {
    return { ok: false, reason: "mime_not_allowed" };
  }
  if (input.byteSize > maxBytes) {
    return { ok: false, reason: "too_large" };
  }
  return { ok: true };
}

export type VirusScanResult = {
  clean: boolean;
  detail?: string;
};

export interface VirusScanner {
  scan(input: { body: Buffer; mimeType: string }): Promise<VirusScanResult>;
}

/** Dev/default scanner — always clean. Wire ClamAV (or similar) in staging/prod later. */
export class NoopVirusScanner implements VirusScanner {
  async scan(): Promise<VirusScanResult> {
    return { clean: true };
  }
}
