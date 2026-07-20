import { describe, expect, it, vi } from "vitest";
import { downloadMetaMedia } from "./meta-media.js";
import { MetaWhatsAppAdapter, sampleMetaMediaWebhook } from "./meta-adapter.js";

describe("MetaWhatsAppAdapter.parseInbound media (S10-02)", () => {
  const adapter = new MetaWhatsAppAdapter({ verifyToken: "t" });

  it("parses image message with media id + caption", () => {
    const messages = adapter.parseInbound(
      sampleMetaMediaWebhook({
        wamid: "wamid.IMG1",
        from: "254712345678",
        type: "image",
        mediaId: "media-123",
        mimeType: "image/jpeg",
        caption: "tree photo",
      }),
      "corr-media"
    );

    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({
      providerEventId: "wamid.IMG1",
      msisdn: "+254712345678",
      text: "tree photo",
      rawType: "image",
      media: {
        kind: "image",
        providerMediaId: "media-123",
        mimeType: "image/jpeg",
        caption: "tree photo",
      },
    });
  });

  it("parses audio message", () => {
    const messages = adapter.parseInbound(
      sampleMetaMediaWebhook({
        wamid: "wamid.AUD1",
        from: "254712345678",
        type: "audio",
        mediaId: "media-aud",
        mimeType: "audio/ogg",
      })
    );

    expect(messages[0]?.media).toMatchObject({
      kind: "audio",
      providerMediaId: "media-aud",
      mimeType: "audio/ogg",
    });
  });
});

describe("downloadMetaMedia", () => {
  it("resolves media id then downloads bytes with auth", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          url: "https://lookaside.fbsbx.com/media",
          mime_type: "image/jpeg",
          file_size: 4,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        headers: { get: () => "image/jpeg" },
        arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer,
      });

    const result = await downloadMetaMedia({
      mediaId: "media-123",
      accessToken: "token",
      graphApiVersion: "v21.0",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(result.body.equals(Buffer.from([1, 2, 3, 4]))).toBe(true);
    expect(result.mimeType).toBe("image/jpeg");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(String(fetchImpl.mock.calls[0]?.[0])).toContain("/v21.0/media-123");
  });
});
