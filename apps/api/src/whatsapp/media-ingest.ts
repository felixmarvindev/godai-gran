/**
 * Ingest inbound WhatsApp image/audio into object storage + media_assets (S10-02).
 */

import { randomUUID } from "node:crypto";
import { downloadMetaMedia, downloadUrlMedia, type InboundMessage } from "@godai/channels";
import {
  DEFAULT_MEDIA_MAX_BYTES,
  NoopVirusScanner,
  validateMediaBytes,
  AssignmentProofService,
  AssignmentRepository,
  EnrolmentRepository,
  LessonLogRepository,
  type ObjectStorage,
  type VirusScanner,
} from "@godai/gran";
import type { PrismaClient } from "@prisma/client";

export type MediaIngestResult =
  | { status: "skipped"; reason: "no_media" }
  | {
      status: "stored";
      mediaAssetId: string;
      assignmentId?: string;
      weekNumber?: number;
      proofAttached?: boolean;
    }
  | { status: "rejected"; mediaAssetId: string; reason: string }
  | { status: "error"; error: string };

export type MediaIngestDeps = {
  prisma: PrismaClient;
  storage: ObjectStorage;
  /** Meta Graph access token — required to fetch Meta media ids. */
  metaAccessToken?: string;
  metaGraphApiVersion?: string;
  /** Optional Wasender/session bearer for CDN URLs. */
  wasenderApiKey?: string;
  maxBytes?: number;
  virusScanner?: VirusScanner;
  fetchImpl?: typeof fetch;
  providerId: string;
  /** When false, skip linking stored media to an open assignment (tests). Default true. */
  attachAssignmentProof?: boolean;
};

function extensionForMime(mimeType: string, kind: string): string {
  const map: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "audio/ogg": "ogg",
    "audio/mpeg": "mp3",
    "audio/mp4": "m4a",
    "audio/aac": "aac",
    "audio/amr": "amr",
  };
  return map[mimeType] ?? (kind === "image" ? "bin" : "audio");
}

export async function ingestInboundMedia(
  message: InboundMessage,
  deps: MediaIngestDeps
): Promise<MediaIngestResult> {
  if (!message.media) {
    return { status: "skipped", reason: "no_media" };
  }

  const media = message.media;
  const maxBytes = deps.maxBytes ?? DEFAULT_MEDIA_MAX_BYTES;
  const virusScanner = deps.virusScanner ?? new NoopVirusScanner();

  const existing = await deps.prisma.mediaAsset.findUnique({
    where: { providerEventId: message.providerEventId },
  });
  if (existing) {
    return existing.status === "stored"
      ? { status: "stored", mediaAssetId: existing.id }
      : {
          status: "rejected",
          mediaAssetId: existing.id,
          reason: existing.rejectReason ?? "duplicate",
        };
  }

  const user = await deps.prisma.user.findUnique({
    where: { msisdn: message.msisdn },
    select: { id: true },
  });
  const userKey = user?.id ?? `msisdn/${message.msisdn.replace(/\+/g, "")}`;

  let body: Buffer;
  let mimeType: string;

  try {
    if (media.providerMediaId) {
      const token = deps.metaAccessToken?.trim();
      if (!token) {
        return { status: "error", error: "META_WHATSAPP_TOKEN required for Meta media download" };
      }
      const downloaded = await downloadMetaMedia({
        mediaId: media.providerMediaId,
        accessToken: token,
        graphApiVersion: deps.metaGraphApiVersion,
        fetchImpl: deps.fetchImpl,
      });
      body = downloaded.body;
      mimeType = media.mimeType ?? downloaded.mimeType;
    } else if (media.url) {
      const downloaded = await downloadUrlMedia({
        url: media.url,
        authorization: deps.wasenderApiKey,
        fetchImpl: deps.fetchImpl,
      });
      body = downloaded.body;
      mimeType = media.mimeType ?? downloaded.mimeType;
    } else {
      return { status: "error", error: "media missing providerMediaId and url" };
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : "download_failed";
    return { status: "error", error: msg };
  }

  mimeType = mimeType.split(";")[0]?.trim().toLowerCase() ?? "application/octet-stream";

  const validation = validateMediaBytes({
    mimeType,
    byteSize: body.byteLength,
    maxBytes,
  });
  if (!validation.ok) {
    const row = await deps.prisma.mediaAsset.create({
      data: {
        userId: user?.id ?? null,
        msisdn: message.msisdn,
        providerId: deps.providerId,
        providerEventId: message.providerEventId,
        providerMediaId: media.providerMediaId ?? null,
        kind: media.kind,
        mimeType,
        byteSize: body.byteLength,
        objectKey: "",
        url: "",
        status: "rejected",
        rejectReason: validation.reason,
      },
    });
    return { status: "rejected", mediaAssetId: row.id, reason: validation.reason };
  }

  const scan = await virusScanner.scan({ body, mimeType });
  if (!scan.clean) {
    const reason = scan.detail ?? "virus_detected";
    const row = await deps.prisma.mediaAsset.create({
      data: {
        userId: user?.id ?? null,
        msisdn: message.msisdn,
        providerId: deps.providerId,
        providerEventId: message.providerEventId,
        providerMediaId: media.providerMediaId ?? null,
        kind: media.kind,
        mimeType,
        byteSize: body.byteLength,
        objectKey: "",
        url: "",
        status: "rejected",
        rejectReason: reason,
      },
    });
    return { status: "rejected", mediaAssetId: row.id, reason };
  }

  const ext = extensionForMime(mimeType, media.kind);
  const objectKey = `${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${ext}`;

  try {
    const stored = await deps.storage.put({
      userKey,
      objectKey,
      body,
      contentType: mimeType,
    });

    const row = await deps.prisma.mediaAsset.create({
      data: {
        userId: user?.id ?? null,
        msisdn: message.msisdn,
        providerId: deps.providerId,
        providerEventId: message.providerEventId,
        providerMediaId: media.providerMediaId ?? null,
        kind: media.kind,
        mimeType,
        byteSize: body.byteLength,
        objectKey: stored.objectKey ?? `${userKey}/${objectKey}`,
        url: stored.url,
        status: "stored",
      },
    });

    if (deps.attachAssignmentProof === false || !user?.id) {
      return { status: "stored", mediaAssetId: row.id, proofAttached: false };
    }

    try {
      const proof = new AssignmentProofService(
        new EnrolmentRepository(deps.prisma),
        new LessonLogRepository(deps.prisma),
        new AssignmentRepository(deps.prisma),
        async ({ mediaAssetId, assignmentId }) => {
          await deps.prisma.mediaAsset.update({
            where: { id: mediaAssetId },
            data: { assignmentId },
          });
        }
      );
      const attached = await proof.attachMediaProof({
        userId: user.id,
        mediaAssetId: row.id,
      });
      if (attached.status === "attached") {
        return {
          status: "stored",
          mediaAssetId: row.id,
          assignmentId: attached.assignment.id,
          weekNumber: attached.weekNumber,
          proofAttached: true,
        };
      }
      return { status: "stored", mediaAssetId: row.id, proofAttached: false };
    } catch {
      return { status: "stored", mediaAssetId: row.id, proofAttached: false };
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : "storage_failed";
    return { status: "error", error: msg };
  }
}
