import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { WhatsAppSender } from "@godai/channels";
import { serializeWhatsAppOutboxBody } from "@godai/gran";
import { sendPendingWhatsApp } from "./whatsapp-outbox.js";

function outboxRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "ob-1",
    status: "pending",
    channel: "whatsapp",
    msisdn: "+254712345678",
    templateId: "gran_lesson_delivery_v1",
    body: serializeWhatsAppOutboxBody({
      templateName: "gran_lesson_delivery_v1",
      languageCode: "en",
      bodyParameters: ["Jane", "Week 1 Day 1", "Soil prep", "Prep beds well."],
      preview: "Hi Jane, Week 1 Lesson 1: Soil prep. Reply 1 when read.",
    }),
    correlationId: "corr-1",
    attempts: 0,
    ...overrides,
  };
}

describe("sendPendingWhatsApp", () => {
  it("sends preview text via WhatsAppSender and marks sent", async () => {
    const row = outboxRow();
    const send = vi.fn().mockResolvedValue({
      providerMessageId: "wasender-msg-1",
      status: "sent",
    });
    const sender: WhatsAppSender = { send };

    const prisma = {
      notificationOutbox: {
        findUnique: vi.fn().mockResolvedValue(row),
        update: vi.fn().mockResolvedValue({ ...row, status: "sent" }),
      },
      notificationDlq: { create: vi.fn() },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
    } as unknown as PrismaClient;

    const result = await sendPendingWhatsApp(prisma, "ob-1", { sender });

    expect(result).toBe("sent");
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        toMsisdn: "+254712345678",
        text: "Hi Jane, Week 1 Lesson 1: Soil prep. Reply 1 when read.",
        templateName: "gran_lesson_delivery_v1",
        correlationId: "corr-1",
      })
    );
    expect(prisma.notificationOutbox.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "ob-1" },
        data: { status: "sent" },
      })
    );
    expect(prisma.auditEvent.create).toHaveBeenCalled();
  });

  it("marks sent via dev log when no sender configured", async () => {
    const row = outboxRow();
    const prisma = {
      notificationOutbox: {
        findUnique: vi.fn().mockResolvedValue(row),
        update: vi.fn().mockResolvedValue({ ...row, status: "sent" }),
      },
      notificationDlq: { create: vi.fn() },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
    } as unknown as PrismaClient;

    const result = await sendPendingWhatsApp(prisma, "ob-1", { sender: null });

    expect(result).toBe("sent");
    expect(prisma.notificationDlq.create).not.toHaveBeenCalled();
    expect(prisma.auditEvent.create).toHaveBeenCalled();
  });

  it("writes DLQ when sender throws", async () => {
    const row = outboxRow();
    const sender: WhatsAppSender = {
      send: vi.fn().mockRejectedValue(new Error("Wasender 401")),
    };
    const prisma = {
      notificationOutbox: {
        findUnique: vi.fn().mockResolvedValue(row),
        update: vi.fn().mockResolvedValue({}),
      },
      notificationDlq: { create: vi.fn() },
      auditEvent: { create: vi.fn() },
    } as unknown as PrismaClient;

    const result = await sendPendingWhatsApp(prisma, "ob-1", { sender });

    expect(result).toBe("failed");
    expect(prisma.notificationDlq.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ outboxId: "ob-1", error: "Wasender 401" }),
      })
    );
  });
});
