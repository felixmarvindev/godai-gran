import { describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import {
  WASENDER_WHATSAPP_PROVIDER_ID,
  sampleWasenderTextWebhook,
  type WasenderWhatsAppAdapter,
  type WhatsAppSender,
} from "@godai/channels";
import type { InboundKeywordHandler } from "@godai/gran";
import type { PrismaClient } from "@prisma/client";
import { createWhatsAppWebhooksRouter } from "./webhooks-whatsapp.js";

const WASENDER_PATH = "/v1/webhooks/whatsapp/wasender";

function createTestApp(deps: Parameters<typeof createWhatsAppWebhooksRouter>[0]) {
  const app = express();
  app.use(
    express.json({
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );
  app.use((_req, res, next) => {
    res.setHeader("x-correlation-id", "test-corr");
    next();
  });
  app.use("/v1/webhooks/whatsapp", createWhatsAppWebhooksRouter(deps));
  return app;
}

describe("POST /v1/webhooks/whatsapp/wasender", () => {
  it("returns 503 when Wasender adapter is not configured", async () => {
    const metaAdapter = {
      verifyWebhook: vi.fn(),
      verifySignature: vi.fn(),
      parseInbound: vi.fn().mockReturnValue([]),
    };
    const prisma = {
      channelProvider: { upsert: vi.fn() },
      webhookEvent: { create: vi.fn() },
    } as unknown as PrismaClient;

    const app = createTestApp({
      metaAdapter: metaAdapter as never,
      prisma,
      wasenderAdapter: null,
    });

    const res = await request(app)
      .post(WASENDER_PATH)
      .send({ event: "messages.received" })
      .expect(503);
    expect(res.body).toEqual({ ok: false, error: "wasender_not_configured" });
  });

  it("records inbound, runs keyword handler, and sends free-form reply via outbox", async () => {
    const payload = sampleWasenderTextWebhook({
      messageId: "wamid.wasender.test.1",
      fromDigits: "254712345678",
      body: "1",
    });

    const parseWebhook = vi.fn().mockResolvedValue([
      {
        providerEventId: "wasender:wamid.wasender.test.1",
        msisdn: "+254712345678",
        channel: "whatsapp",
        text: "1",
        timestamp: new Date(),
        rawType: "messages.received",
        correlationId: "test-corr",
      },
    ]);

    const wasenderAdapter = { parseWebhook } as unknown as WasenderWhatsAppAdapter;
    const send = vi.fn().mockResolvedValue({
      providerMessageId: "reply-1",
      status: "sent",
    });
    const whatsappSender: WhatsAppSender = { send };

    const keywordHandler = {
      handle: vi.fn().mockResolvedValue({
        handled: true,
        action: "confirm_read",
        reply: "Thanks — lesson marked as read.",
        lessonLogId: "ll-1",
      }),
    } as unknown as InboundKeywordHandler;

    const outboxRow = {
      id: "ob-kw-1",
      status: "pending",
      channel: "whatsapp",
      msisdn: "+254712345678",
      templateId: "gran_keyword_reply_v1",
      body: "Thanks — lesson marked as read.",
      correlationId: "test-corr",
      attempts: 0,
    };

    const prisma = {
      channelProvider: { upsert: vi.fn().mockResolvedValue({}) },
      webhookEvent: { create: vi.fn().mockResolvedValue({}) },
      notificationOutbox: {
        create: vi.fn().mockResolvedValue(outboxRow),
        findUnique: vi.fn().mockResolvedValue(outboxRow),
        update: vi.fn().mockResolvedValue({ ...outboxRow, status: "sent" }),
      },
      notificationDlq: { create: vi.fn() },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
    } as unknown as PrismaClient;

    const metaAdapter = {
      verifyWebhook: vi.fn(),
      verifySignature: vi.fn(),
      parseInbound: vi.fn().mockReturnValue([]),
    };

    const app = createTestApp({
      metaAdapter: metaAdapter as never,
      prisma,
      wasenderAdapter,
      whatsappSender,
      keywordHandler,
    });

    const res = await request(app).post(WASENDER_PATH).send(payload).expect(200);
    expect(res.body).toEqual({ ok: true });

    expect(parseWebhook).toHaveBeenCalled();
    expect(prisma.channelProvider.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: WASENDER_WHATSAPP_PROVIDER_ID },
      })
    );
    expect(prisma.webhookEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          providerId: WASENDER_WHATSAPP_PROVIDER_ID,
          idempotencyKey: "wasender:wamid.wasender.test.1",
        }),
      })
    );
    expect(keywordHandler.handle).toHaveBeenCalledWith({
      msisdn: "+254712345678",
      text: "1",
    });
    expect(prisma.notificationOutbox.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        idempotencyKey: "wa-keyword:wasender:wamid.wasender.test.1:confirm_read",
        body: "Thanks — lesson marked as read.",
        channel: "whatsapp",
      }),
    });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        toMsisdn: "+254712345678",
        text: "Thanks — lesson marked as read.",
        correlationId: "test-corr",
      })
    );
  });

  it("dedupes when webhook_events unique constraint fires", async () => {
    const parseWebhook = vi.fn().mockResolvedValue([
      {
        providerEventId: "wasender:dup-1",
        msisdn: "+254712345678",
        channel: "whatsapp",
        text: "1",
        timestamp: new Date(),
        rawType: "messages.received",
      },
    ]);

    const uniqueError = Object.assign(new Error("Unique"), { code: "P2002" });
    const keywordHandler = {
      handle: vi.fn(),
    } as unknown as InboundKeywordHandler;

    const prisma = {
      channelProvider: { upsert: vi.fn().mockResolvedValue({}) },
      webhookEvent: { create: vi.fn().mockRejectedValue(uniqueError) },
    } as unknown as PrismaClient;

    const app = createTestApp({
      metaAdapter: {
        verifyWebhook: vi.fn(),
        verifySignature: vi.fn(),
        parseInbound: vi.fn().mockReturnValue([]),
      } as never,
      prisma,
      wasenderAdapter: { parseWebhook } as unknown as WasenderWhatsAppAdapter,
      keywordHandler,
    });

    await request(app)
      .post(WASENDER_PATH)
      .send(
        sampleWasenderTextWebhook({ messageId: "dup-1", fromDigits: "254712345678", body: "1" })
      )
      .expect(200);

    expect(keywordHandler.handle).not.toHaveBeenCalled();
  });
});
