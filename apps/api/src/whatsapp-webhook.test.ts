import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { META_WHATSAPP_PROVIDER_ID, sampleMetaTextWebhook } from "@godai/channels";
import { createApp } from "./app.js";
import { prisma } from "./prisma.js";

export const WHATSAPP_WEBHOOK_PATH = "/v1/webhooks/whatsapp/meta";
const VERIFY_TOKEN = "test-meta-verify";
const runIntegration = process.env.RUN_INTEGRATION_TESTS === "1";

describe("GET /v1/webhooks/whatsapp/meta (unit)", () => {
  it("echoes hub.challenge when verify token matches", async () => {
    const app = createApp({ NODE_ENV: "test", META_VERIFY_TOKEN: VERIFY_TOKEN });

    const res = await request(app)
      .get(WHATSAPP_WEBHOOK_PATH)
      .query({
        "hub.mode": "subscribe",
        "hub.verify_token": VERIFY_TOKEN,
        "hub.challenge": "challenge-abc",
      })
      .expect(200);

    expect(res.headers["content-type"]).toMatch(/text\/plain/);
    expect(res.text).toBe("challenge-abc");
    expect(res.headers["x-correlation-id"]).toBeTruthy();
  });

  it("returns 403 when verify token is wrong", async () => {
    const app = createApp({ NODE_ENV: "test", META_VERIFY_TOKEN: VERIFY_TOKEN });

    await request(app)
      .get(WHATSAPP_WEBHOOK_PATH)
      .query({
        "hub.mode": "subscribe",
        "hub.verify_token": "wrong",
        "hub.challenge": "x",
      })
      .expect(403);
  });
});

describe.runIf(runIntegration)("POST /v1/webhooks/whatsapp/meta (integration)", () => {
  const wamid = `wamid.test.${randomUUID()}`;

  beforeAll(async () => {
    await prisma.$queryRaw`SELECT 1`;
    await prisma.webhookEvent.deleteMany({
      where: { providerId: META_WHATSAPP_PROVIDER_ID, idempotencyKey: wamid },
    });
  });

  afterAll(async () => {
    await prisma.webhookEvent.deleteMany({
      where: { providerId: META_WHATSAPP_PROVIDER_ID, idempotencyKey: wamid },
    });
  });

  it("accepts Meta text payload and records webhook_events", async () => {
    const app = createApp({ NODE_ENV: "test", META_VERIFY_TOKEN: VERIFY_TOKEN });
    const payload = sampleMetaTextWebhook({
      wamid,
      from: "254712345678",
      body: "1",
    });

    const res = await request(app).post(WHATSAPP_WEBHOOK_PATH).send(payload).expect(200);
    expect(res.body).toEqual({ ok: true });

    const row = await prisma.webhookEvent.findUnique({ where: { idempotencyKey: wamid } });
    expect(row).not.toBeNull();
    expect(row?.providerId).toBe(META_WHATSAPP_PROVIDER_ID);
    expect(row?.eventType).toBe("whatsapp.message");
    expect(row?.processedAt).not.toBeNull();
  });

  it("dedupes the same wamid (idempotent)", async () => {
    const app = createApp({ NODE_ENV: "test", META_VERIFY_TOKEN: VERIFY_TOKEN });
    const payload = sampleMetaTextWebhook({
      wamid,
      from: "254712345678",
      body: "1",
    });

    await request(app).post(WHATSAPP_WEBHOOK_PATH).send(payload).expect(200);

    const count = await prisma.webhookEvent.count({ where: { idempotencyKey: wamid } });
    expect(count).toBe(1);
  });

  it("acks statuses-only payload with 200 and no new message row", async () => {
    const app = createApp({ NODE_ENV: "test", META_VERIFY_TOKEN: VERIFY_TOKEN });
    const statusOnly = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "WABA",
          changes: [
            {
              field: "messages",
              value: {
                statuses: [
                  { id: "wamid.status.only", status: "delivered", timestamp: "1710000000" },
                ],
              },
            },
          ],
        },
      ],
    };

    await request(app).post(WHATSAPP_WEBHOOK_PATH).send(statusOnly).expect(200);

    const row = await prisma.webhookEvent.findUnique({
      where: { idempotencyKey: "wamid.status.only" },
    });
    expect(row).toBeNull();
  });
});

describe("WhatsApp webhook path constant", () => {
  it("is mounted at expected path", () => {
    expect(WHATSAPP_WEBHOOK_PATH).toBe("/v1/webhooks/whatsapp/meta");
  });
});
