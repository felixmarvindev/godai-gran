import { Router, type Request, type Response } from "express";
import { ValidationError } from "@godai/platform-kernel";
import type { MetaWhatsAppAdapter } from "@godai/channels";
import type { InboundKeywordHandler } from "@godai/gran";
import type { PrismaClient } from "@prisma/client";
import {
  ensureMetaWhatsAppProvider,
  recordWhatsAppWebhookEvent,
} from "../whatsapp/webhook-events.js";

function correlationIdFrom(res: Response): string {
  return (res.getHeader("x-correlation-id") as string | undefined) ?? "unknown";
}

type RequestWithRawBody = Request & { rawBody?: Buffer };

export function createWhatsAppWebhooksRouter(
  adapter: MetaWhatsAppAdapter,
  prisma: PrismaClient,
  keywordHandler?: InboundKeywordHandler
): Router {
  const router = Router();
  let providerReady: Promise<void> | null = null;

  function ensureProvider(): Promise<void> {
    if (!providerReady) {
      providerReady = ensureMetaWhatsAppProvider(prisma);
    }
    return providerReady;
  }

  router.get("/meta", (req, res) => {
    const correlationId = correlationIdFrom(res);
    const mode = queryString(req.query["hub.mode"]);
    const token = queryString(req.query["hub.verify_token"]);
    const challenge = queryString(req.query["hub.challenge"]);

    try {
      const echo = adapter.verifyWebhook(mode, token, challenge);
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
      adapter.verifySignature(rawBody, req.header("x-hub-signature-256") ?? undefined);

      const inbound = adapter.parseInbound(req.body, correlationId);
      await ensureProvider();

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
            })
          );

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

  return router;
}

function queryString(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return undefined;
}
