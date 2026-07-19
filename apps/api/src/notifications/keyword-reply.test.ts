import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { WhatsAppSender } from "@godai/channels";
import {
  enqueueAndSendKeywordReply,
  keywordReplyIdempotencyKey,
  KEYWORD_REPLY_TEMPLATE_ID,
} from "./keyword-reply.js";

describe("keyword-reply (S8-06)", () => {
  it("builds stable idempotency keys", () => {
    expect(keywordReplyIdempotencyKey("wasender:abc", "help")).toBe("wa-keyword:wasender:abc:help");
  });

  it("enqueues free-form reply and flushes via WhatsAppSender", async () => {
    const send = vi.fn().mockResolvedValue({
      providerMessageId: "msg-1",
      status: "sent",
    });
    const sender: WhatsAppSender = { send };

    const outboxRow = {
      id: "ob-kw-1",
      status: "pending",
      channel: "whatsapp",
      msisdn: "+254712345678",
      templateId: KEYWORD_REPLY_TEMPLATE_ID,
      body: "Dial *384# for help.",
      correlationId: "corr-1",
      attempts: 0,
    };

    const prisma = {
      notificationOutbox: {
        create: vi.fn().mockResolvedValue(outboxRow),
        findUnique: vi.fn().mockResolvedValue(outboxRow),
        update: vi.fn().mockResolvedValue({ ...outboxRow, status: "sent" }),
      },
      notificationDlq: { create: vi.fn() },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
    } as unknown as PrismaClient;

    const result = await enqueueAndSendKeywordReply({
      prisma,
      whatsappSender: sender,
      msisdn: "+254712345678",
      reply: "Dial *384# for help.",
      action: "help",
      providerEventId: "wasender:msg-1",
      correlationId: "corr-1",
    });

    expect(result).toEqual({ outboxId: "ob-kw-1", status: "sent" });
    expect(prisma.notificationOutbox.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        channel: "whatsapp",
        templateId: KEYWORD_REPLY_TEMPLATE_ID,
        idempotencyKey: "wa-keyword:wasender:msg-1:help",
        body: "Dial *384# for help.",
      }),
    });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        toMsisdn: "+254712345678",
        text: "Dial *384# for help.",
        correlationId: "corr-1",
      })
    );
  });

  it("skips flush when outbox row already exists (idempotent)", async () => {
    const uniqueError = Object.assign(new Error("Unique"), { code: "P2002" });
    const send = vi.fn();
    const prisma = {
      notificationOutbox: {
        create: vi.fn().mockRejectedValue(uniqueError),
        findUnique: vi.fn().mockResolvedValue({ id: "ob-existing" }),
        update: vi.fn(),
      },
      notificationDlq: { create: vi.fn() },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
    } as unknown as PrismaClient;

    const result = await enqueueAndSendKeywordReply({
      prisma,
      whatsappSender: { send } as WhatsAppSender,
      msisdn: "+254712345678",
      reply: "Already sent",
      action: "progress",
      providerEventId: "wasender:dup",
      correlationId: "corr",
    });

    expect(result).toEqual({ outboxId: "ob-existing", status: "duplicate" });
    expect(send).not.toHaveBeenCalled();
  });

  it("marks sent via dev log when no sender configured", async () => {
    const outboxRow = {
      id: "ob-kw-2",
      status: "pending",
      channel: "whatsapp",
      msisdn: "+254712345678",
      templateId: KEYWORD_REPLY_TEMPLATE_ID,
      body: "Paused.",
      correlationId: null,
      attempts: 0,
    };
    const prisma = {
      notificationOutbox: {
        create: vi.fn().mockResolvedValue(outboxRow),
        findUnique: vi.fn().mockResolvedValue(outboxRow),
        update: vi.fn().mockResolvedValue({ ...outboxRow, status: "sent" }),
      },
      notificationDlq: { create: vi.fn() },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
    } as unknown as PrismaClient;

    const result = await enqueueAndSendKeywordReply({
      prisma,
      whatsappSender: null,
      msisdn: "+254712345678",
      reply: "Paused.",
      action: "stop",
      providerEventId: "meta:wamid.1",
      correlationId: "corr-2",
    });

    expect(result?.status).toBe("sent");
    expect(prisma.notificationOutbox.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: "sent" },
      })
    );
  });
});
