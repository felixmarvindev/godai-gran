import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocalObjectStorage, NoopVirusScanner, validateMediaBytes } from "@godai/gran";
import { ingestInboundMedia } from "./media-ingest.js";

function mockPrisma(overrides?: {
  userId?: string | null;
  existing?: { id: string; status: string; rejectReason?: string | null } | null;
}) {
  const created: Array<Record<string, unknown>> = [];
  return {
    created,
    prisma: {
      mediaAsset: {
        findUnique: vi.fn(async () => overrides?.existing ?? null),
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const row = { id: `ma-${created.length + 1}`, ...data };
          created.push(row);
          return row;
        }),
      },
      user: {
        findUnique: vi.fn(async () =>
          overrides?.userId === null ? null : { id: overrides?.userId ?? "user-1" }
        ),
      },
    },
  };
}

describe("validateMediaBytes", () => {
  it("accepts jpeg within size limit", () => {
    expect(validateMediaBytes({ mimeType: "image/jpeg", byteSize: 1000 })).toEqual({ ok: true });
  });

  it("rejects disallowed mime", () => {
    expect(validateMediaBytes({ mimeType: "application/pdf", byteSize: 100 })).toEqual({
      ok: false,
      reason: "mime_not_allowed",
    });
  });

  it("rejects oversized payload", () => {
    expect(
      validateMediaBytes({ mimeType: "image/jpeg", byteSize: 20_000_000, maxBytes: 1000 })
    ).toEqual({ ok: false, reason: "too_large" });
  });
});

describe("ingestInboundMedia (S10-02)", () => {
  let tmpDir: string;

  afterEach(async () => {
    if (tmpDir) {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });

  it("stores Meta media after download + checks", async () => {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "gran-media-"));
    const storage = new LocalObjectStorage(tmpDir);
    const { prisma, created } = mockPrisma();

    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          url: "https://cdn.example/img",
          mime_type: "image/jpeg",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        headers: { get: () => "image/jpeg" },
        arrayBuffer: async () => new Uint8Array([9, 9, 9]).buffer,
      });

    const result = await ingestInboundMedia(
      {
        providerEventId: "wamid.1",
        msisdn: "+254711000001",
        channel: "whatsapp",
        text: "proof",
        timestamp: new Date(),
        rawType: "image",
        media: {
          kind: "image",
          providerMediaId: "media-1",
          mimeType: "image/jpeg",
          caption: "proof",
        },
      },
      {
        prisma: prisma as never,
        storage,
        providerId: "meta_whatsapp_primary",
        metaAccessToken: "token",
        virusScanner: new NoopVirusScanner(),
        fetchImpl: fetchImpl as unknown as typeof fetch,
        attachAssignmentProof: false,
      }
    );

    expect(result).toMatchObject({ status: "stored" });
    expect(created[0]).toMatchObject({
      status: "stored",
      kind: "image",
      mimeType: "image/jpeg",
      userId: "user-1",
    });
  });

  it("rejects disallowed mime without storing bytes", async () => {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "gran-media-"));
    const storage = new LocalObjectStorage(tmpDir);
    const putSpy = vi.spyOn(storage, "put");
    const { prisma, created } = mockPrisma();

    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          url: "https://cdn.example/doc",
          mime_type: "application/pdf",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        headers: { get: () => "application/pdf" },
        arrayBuffer: async () => new Uint8Array([1]).buffer,
      });

    const result = await ingestInboundMedia(
      {
        providerEventId: "wamid.2",
        msisdn: "+254711000001",
        channel: "whatsapp",
        text: "",
        timestamp: new Date(),
        media: { kind: "image", providerMediaId: "media-2", mimeType: "application/pdf" },
      },
      {
        prisma: prisma as never,
        storage,
        providerId: "meta_whatsapp_primary",
        metaAccessToken: "token",
        fetchImpl: fetchImpl as unknown as typeof fetch,
        attachAssignmentProof: false,
      }
    );

    expect(result).toMatchObject({ status: "rejected", reason: "mime_not_allowed" });
    expect(putSpy).not.toHaveBeenCalled();
    expect(created[0]?.status).toBe("rejected");
  });

  it("skips when message has no media", async () => {
    const { prisma } = mockPrisma();
    const result = await ingestInboundMedia(
      {
        providerEventId: "wamid.3",
        msisdn: "+254711000001",
        channel: "whatsapp",
        text: "1",
        timestamp: new Date(),
      },
      {
        prisma: prisma as never,
        storage: new LocalObjectStorage(await mkdtemp(path.join(os.tmpdir(), "gran-media-"))),
        providerId: "meta_whatsapp_primary",
      }
    );
    expect(result).toEqual({ status: "skipped", reason: "no_media" });
  });
});
