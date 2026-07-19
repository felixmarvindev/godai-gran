import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { LessonDeliveryService, LessonDto, EnrolmentDto } from "@godai/gran";
import { pushLessonToUser } from "./lesson-push.js";

const now = new Date("2026-07-13T05:00:00.000Z");

const lesson: LessonDto = {
  id: "lesson-1",
  courseId: "course-1",
  weekNumber: 1,
  lessonNumber: 1,
  dayOfWeek: 1,
  verticalId: "vert-1",
  title: "Intro",
  bodyText: "Plant healthy seedlings.",
  contentType: "text",
  mediaUrl: null,
  ussdScreens: null,
  templateLogicalId: "gran_lesson_delivery_v1",
  status: "published",
  publishedAt: now,
  version: 1,
  createdAt: now,
  updatedAt: now,
};

const enrolment: EnrolmentDto = {
  id: "enr-1",
  userId: "user-1",
  courseId: "course-1",
  currentWeek: 1,
  currentLesson: 2,
  status: "active",
  createdAt: now,
  updatedAt: now,
};

const allowlistPolicy = { nodeEnv: "test" as const, allowlist: [] as string[] };

describe("pushLessonToUser", () => {
  it("TC-19: SMS-preferred user enqueues SMS lesson not WhatsApp", async () => {
    const created: Array<Record<string, unknown>> = [];
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "user-1",
          msisdn: "+254700000001",
          fullName: "Jane Farmer",
          whatsappOptedIn: false,
        }),
      },
      notificationOutbox: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          created.push(data);
          return { id: "outbox-sms-1", ...data };
        }),
        findUnique: vi.fn().mockResolvedValue({
          id: "outbox-sms-1",
          status: "pending",
          channel: "sms",
          msisdn: "+254700000001",
          templateId: "gran_lesson_delivery_v1",
          body: "x",
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      notificationDlq: { create: vi.fn() },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
    } as unknown as PrismaClient;

    const deliveryService = {
      deliverForUser: vi.fn().mockResolvedValue({
        status: "delivered",
        enrolment,
        lesson,
        log: {
          id: "log-1",
          userId: "user-1",
          lessonId: "lesson-1",
          channel: "sms",
          providerId: null,
          deliveredAt: now,
          readConfirmedAt: null,
          createdAt: now,
        },
        advanced: true,
      }),
    } as unknown as LessonDeliveryService;

    const result = await pushLessonToUser(
      prisma,
      deliveryService,
      null,
      allowlistPolicy,
      "user-1",
      { now }
    );

    expect(result.channel).toBe("sms");
    expect(deliveryService.deliverForUser).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({ channel: "sms" })
    );
    expect(created[0]?.channel).toBe("sms");
    expect(created[0]?.templateId).toBe("gran_lesson_delivery_v1");
    expect(created[0]?.idempotencyKey).toBe("lesson:user-1:lesson-1:sms");
  });

  it("WhatsApp opt-in enqueues WA outbox", async () => {
    const created: Array<Record<string, unknown>> = [];
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "user-1",
          msisdn: "+254700000002",
          fullName: "Jane Farmer",
          whatsappOptedIn: true,
        }),
      },
      notificationOutbox: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          created.push(data);
          return { id: `outbox-${created.length}`, ...data };
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          if (where.id === "outbox-1") {
            return {
              id: "outbox-1",
              status: "pending",
              channel: "whatsapp",
              msisdn: "+254700000002",
              templateId: "gran_lesson_delivery_v1",
              body: "wa",
            };
          }
          return null;
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      notificationDlq: { create: vi.fn() },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
    } as unknown as PrismaClient;

    const deliveryService = {
      deliverForUser: vi.fn().mockResolvedValue({
        status: "delivered",
        enrolment,
        lesson,
        log: {
          id: "log-1",
          userId: "user-1",
          lessonId: "lesson-1",
          channel: "whatsapp",
          providerId: null,
          deliveredAt: now,
          readConfirmedAt: null,
          createdAt: now,
        },
        advanced: true,
      }),
    } as unknown as LessonDeliveryService;

    const result = await pushLessonToUser(
      prisma,
      deliveryService,
      null,
      allowlistPolicy,
      "user-1",
      { now }
    );

    expect(result.channel).toBe("whatsapp");
    expect(created[0]?.channel).toBe("whatsapp");
    expect(String(created[0]?.body)).toContain("gran_lesson_delivery_v1");
    expect(created).toHaveLength(1);
    expect(result.smsFallbackOutboxId).toBeUndefined();
  });

  it("enqueues SMS fallback when WhatsApp flush fails", async () => {
    const created: Array<Record<string, unknown>> = [];
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "user-1",
          msisdn: "+254700000003",
          fullName: "Jane Farmer",
          whatsappOptedIn: true,
        }),
      },
      notificationOutbox: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          created.push(data);
          return { id: `outbox-${created.length}`, ...data };
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          if (where.id === "outbox-1") {
            return {
              id: "outbox-1",
              status: "pending",
              channel: "whatsapp",
              msisdn: "+254700000003",
              templateId: "gran_lesson_delivery_v1",
              body: "wa",
            };
          }
          if (where.id === "outbox-2") {
            return {
              id: "outbox-2",
              status: "pending",
              channel: "sms",
              msisdn: "+254700000003",
              templateId: "gran_lesson_delivery_v1",
              body: "sms",
            };
          }
          return null;
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      notificationDlq: { create: vi.fn().mockResolvedValue({}) },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
    } as unknown as PrismaClient;

    const deliveryService = {
      deliverForUser: vi.fn().mockResolvedValue({
        status: "delivered",
        enrolment,
        lesson,
        log: {
          id: "log-1",
          userId: "user-1",
          lessonId: "lesson-1",
          channel: "whatsapp",
          providerId: null,
          deliveredAt: now,
          readConfirmedAt: null,
          createdAt: now,
        },
        advanced: true,
      }),
    } as unknown as LessonDeliveryService;

    const result = await pushLessonToUser(
      prisma,
      deliveryService,
      null,
      allowlistPolicy,
      "user-1",
      { now, forceWhatsAppFail: true }
    );

    expect(result.channel).toBe("whatsapp");
    expect(created.map((c) => c.channel)).toEqual(["whatsapp", "sms"]);
    expect(created[1]?.idempotencyKey).toBe("lesson:user-1:lesson-1:sms-fallback");
    expect(result.smsFallbackOutboxId).toBe("outbox-2");
  });

  it("does not enqueue when delivery is skipped", async () => {
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "user-1",
          msisdn: "+254700000004",
          fullName: "Jane",
          whatsappOptedIn: false,
        }),
      },
      notificationOutbox: { create: vi.fn() },
    } as unknown as PrismaClient;

    const deliveryService = {
      deliverForUser: vi.fn().mockResolvedValue({
        status: "skipped",
        reason: "weekend",
        enrolment,
      }),
    } as unknown as LessonDeliveryService;

    const result = await pushLessonToUser(
      prisma,
      deliveryService,
      null,
      allowlistPolicy,
      "user-1",
      { now }
    );

    expect(result.delivery.status).toBe("skipped");
    expect(prisma.notificationOutbox.create).not.toHaveBeenCalled();
  });
});
