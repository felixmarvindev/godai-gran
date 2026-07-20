import { Router, type Request, type Response } from "express";
import { ValidationError } from "@godai/platform-kernel";
import type { MetaWhatsAppAdapter, WasenderWhatsAppAdapter, WhatsAppSender } from "@godai/channels";
import { META_WHATSAPP_PROVIDER_ID, WASENDER_WHATSAPP_PROVIDER_ID } from "@godai/channels";
import type { InboundKeywordHandler, ObjectStorage } from "@godai/gran";
import type { PrismaClient } from "@prisma/client";
import {
  ensureMetaWhatsAppProvider,
  ensureWasenderWhatsAppProvider,
  recordWhatsAppWebhookEvent,
} from "../whatsapp/webhook-events.js";
import { enqueueAndSendKeywordReply } from "../notifications/keyword-reply.js";
import { ingestInboundMedia } from "../whatsapp/media-ingest.js";

function correlationIdFrom(res: Response): string {
  return (res.getHeader("x-correlation-id") as string | undefined) ?? "unknown";
}

type RequestWithRawBody = Request & { rawBody?: Buffer };

export type WhatsAppWebhooksDeps = {
  metaAdapter: MetaWhatsAppAdapter;
  prisma: PrismaClient;
  keywordHandler?: InboundKeywordHandler;
  wasenderAdapter?: WasenderWhatsAppAdapter | null;
  whatsappSender?: WhatsAppSender | null;
  /** When set, inbound image/audio are downloaded and stored (S10-02). */
  mediaStorage?: ObjectStorage | null;
  metaAccessToken?: string;
  metaGraphApiVersion?: string;
  wasenderApiKey?: string;
  mediaMaxBytes?: number;
};

/**
 * WhatsApp webhooks — Meta (`/meta`) + Wasender (`/wasender`).
 * Keyword replies enqueue on WA outbox (idempotent) then flush (S8-06).
 */
export function createWhatsAppWebhooksRouter(
  metaAdapterOrDeps: MetaWhatsAppAdapter | WhatsAppWebhooksDeps,
  prismaMaybe?: PrismaClient,
  keywordHandlerMaybe?: InboundKeywordHandler
): Router {
  const deps: WhatsAppWebhooksDeps =
    typeof (metaAdapterOrDeps as WhatsAppWebhooksDeps).metaAdapter !== "undefined"
      ? (metaAdapterOrDeps as WhatsAppWebhooksDeps)
      : {
          metaAdapter: metaAdapterOrDeps as MetaWhatsAppAdapter,
          prisma: prismaMaybe!,
          keywordHandler: keywordHandlerMaybe,
        };

  const { metaAdapter, prisma, keywordHandler, wasenderAdapter, whatsappSender, mediaStorage } =
    deps;
  const router = Router();
  let metaProviderReady: Promise<void> | null = null;
  let wasenderProviderReady: Promise<void> | null = null;

  async function maybeIngestMedia(
    message: Parameters<typeof ingestInboundMedia>[0],
    providerId: string,
    correlationId: string,
    provider: string
  ): Promise<void> {
    if (!mediaStorage || !message.media) {
      return;
    }
    try {
      const result = await ingestInboundMedia(message, {
        prisma,
        storage: mediaStorage,
        providerId,
        metaAccessToken: deps.metaAccessToken,
        metaGraphApiVersion: deps.metaGraphApiVersion,
        wasenderApiKey: deps.wasenderApiKey,
        maxBytes: deps.mediaMaxBytes,
      });
      console.info(
        JSON.stringify({
          level: "info",
          message: "whatsapp media ingest",
          correlationId,
          provider,
          providerEventId: message.providerEventId,
          msisdn: message.msisdn,
          result,
        })
      );
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : "Unknown error";
      console.error(
        JSON.stringify({
          level: "error",
          message: "whatsapp media ingest failed",
          correlationId,
          provider,
          providerEventId: message.providerEventId,
          error: errMsg,
        })
      );
    }
  }

  function ensureMetaProvider(): Promise<void> {
    if (!metaProviderReady) {
      metaProviderReady = ensureMetaWhatsAppProvider(prisma);
    }
    return metaProviderReady;
  }

  function ensureWasenderProvider(): Promise<void> {
    if (!wasenderProviderReady) {
      wasenderProviderReady = ensureWasenderWhatsAppProvider(prisma);
    }
    return wasenderProviderReady;
  }

  async function dispatchKeywordReply(
    msisdn: string,
    reply: string | null | undefined,
    action: string,
    providerEventId: string,
    correlationId: string,
    provider: string
  ): Promise<void> {
    if (!reply?.trim()) {
      return;
    }
    try {
      const result = await enqueueAndSendKeywordReply({
        prisma,
        whatsappSender: whatsappSender ?? null,
        msisdn,
        reply,
        action,
        providerEventId,
        correlationId,
      });
      console.info(
        JSON.stringify({
          level: "info",
          message: "whatsapp keyword reply dispatched",
          correlationId,
          provider,
          msisdn,
          action,
          outboxId: result?.outboxId ?? null,
          status: result?.status ?? null,
          replyPreview: reply.slice(0, 60),
        })
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(
        JSON.stringify({
          level: "error",
          message: "whatsapp keyword reply failed",
          correlationId,
          provider,
          msisdn,
          error: message,
        })
      );
    }
  }

  router.get("/meta", (req, res) => {
    const correlationId = correlationIdFrom(res);
    const mode = queryString(req.query["hub.mode"]);
    const token = queryString(req.query["hub.verify_token"]);
    const challenge = queryString(req.query["hub.challenge"]);

    try {
      const echo = metaAdapter.verifyWebhook(mode, token, challenge);
      console.info(
        JSON.stringify({
          level: "info",
          message: "whatsapp webhook verified",
          correlationId,
          provider: "meta",
        })
      );
      res.status(200).type("text/plain").send(echo);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.warn(
        JSON.stringify({
          level: "warn",
          message: "whatsapp webhook verify failed",
          correlationId,
          provider: "meta",
          error: message,
        })
      );
      res.status(403).type("text/plain").send("Forbidden");
    }
  });

  router.post("/meta", async (req, res) => {
    const correlationId = correlationIdFrom(res);

    try {
      const rawBody = (req as RequestWithRawBody).rawBody ?? Buffer.from(JSON.stringify(req.body));
      metaAdapter.verifySignature(rawBody, req.header("x-hub-signature-256") ?? undefined);

      const inbound = metaAdapter.parseInbound(req.body, correlationId);
      await ensureMetaProvider();

      let accepted = 0;
      let duplicates = 0;

      for (const message of inbound) {
        const result = await recordWhatsAppWebhookEvent(prisma, message, req.body);
        if (result.isNew) {
          accepted += 1;
          console.info(
            JSON.stringify({
              level: "info",
              message: "whatsapp inbound accepted",
              correlationId,
              provider: "meta",
              providerEventId: message.providerEventId,
              msisdn: message.msisdn,
              textPreview: message.text.slice(0, 40),
              rawType: message.rawType,
              hasMedia: Boolean(message.media),
            })
          );

          await maybeIngestMedia(message, META_WHATSAPP_PROVIDER_ID, correlationId, "meta");

          if (keywordHandler) {
            const handled = await keywordHandler.handle({
              msisdn: message.msisdn,
              text: message.text,
            });
            console.info(
              JSON.stringify({
                level: "info",
                message: "whatsapp keyword handled",
                correlationId,
                provider: "meta",
                action: handled.action,
                handled: handled.handled,
                lessonLogId: handled.lessonLogId,
                replyPreview: handled.reply?.slice(0, 60) ?? null,
              })
            );
            await dispatchKeywordReply(
              message.msisdn,
              handled.reply,
              handled.action,
              message.providerEventId,
              correlationId,
              "meta"
            );
          }
        } else {
          duplicates += 1;
        }
      }

      console.info(
        JSON.stringify({
          level: "info",
          message: "whatsapp webhook processed",
          correlationId,
          provider: "meta",
          inboundCount: inbound.length,
          accepted,
          duplicates,
        })
      );

      res.status(200).json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(
        JSON.stringify({
          level: "error",
          message: "whatsapp webhook failed",
          correlationId,
          provider: "meta",
          error: message,
        })
      );

      if (error instanceof ValidationError) {
        res.status(403).json({ ok: false, error: "invalid_request" });
        return;
      }

      res.status(500).json({ ok: false });
    }
  });

  router.post("/wasender", async (req, res) => {
    const correlationId = correlationIdFrom(res);

    if (!wasenderAdapter) {
      console.warn(
        JSON.stringify({
          level: "warn",
          message: "wasender webhook received but adapter not configured",
          correlationId,
        })
      );
      res.status(503).json({ ok: false, error: "wasender_not_configured" });
      return;
    }

    try {
      const rawBody =
        (req as RequestWithRawBody).rawBody?.toString("utf8") ?? JSON.stringify(req.body);

      const inbound = await wasenderAdapter.parseWebhook(
        {
          getHeader: (name) => req.header(name),
          getRawBody: () => rawBody,
        },
        correlationId
      );

      await ensureWasenderProvider();

      let accepted = 0;
      let duplicates = 0;

      for (const message of inbound) {
        const result = await recordWhatsAppWebhookEvent(
          prisma,
          message,
          req.body,
          WASENDER_WHATSAPP_PROVIDER_ID
        );
        if (result.isNew) {
          accepted += 1;
          console.info(
            JSON.stringify({
              level: "info",
              message: "whatsapp inbound accepted",
              correlationId,
              provider: "wasender",
              providerEventId: message.providerEventId,
              msisdn: message.msisdn,
              textPreview: message.text.slice(0, 40),
              rawType: message.rawType,
              hasMedia: Boolean(message.media),
            })
          );

          await maybeIngestMedia(message, WASENDER_WHATSAPP_PROVIDER_ID, correlationId, "wasender");

          if (keywordHandler) {
            const handled = await keywordHandler.handle({
              msisdn: message.msisdn,
              text: message.text,
            });
            console.info(
              JSON.stringify({
                level: "info",
                message: "whatsapp keyword handled",
                correlationId,
                provider: "wasender",
                action: handled.action,
                handled: handled.handled,
                lessonLogId: handled.lessonLogId,
                replyPreview: handled.reply?.slice(0, 60) ?? null,
              })
            );
            await dispatchKeywordReply(
              message.msisdn,
              handled.reply,
              handled.action,
              message.providerEventId,
              correlationId,
              "wasender"
            );
          }
        } else {
          duplicates += 1;
        }
      }

      console.info(
        JSON.stringify({
          level: "info",
          message: "whatsapp webhook processed",
          correlationId,
          provider: "wasender",
          inboundCount: inbound.length,
          accepted,
          duplicates,
        })
      );

      res.status(200).json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(
        JSON.stringify({
          level: "error",
          message: "whatsapp webhook failed",
          correlationId,
          provider: "wasender",
          error: message,
        })
      );

      if (error instanceof ValidationError) {
        res.status(403).json({ ok: false, error: "invalid_request" });
        return;
      }

      res.status(500).json({ ok: false });
    }
  });

  return router;
}

function queryString(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return undefined;
}
