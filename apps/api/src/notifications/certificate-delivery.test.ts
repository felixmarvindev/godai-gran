import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { SmsAdapter } from "@godai/channels";
import type { CertificateStorage } from "@godai/gran";
import { issueCertificateAndNotify } from "./certificate-delivery.js";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";

const allowlist: SmsAllowlistPolicy = { nodeEnv: "test", allowlist: ["+254711000001"] };

describe("issueCertificateAndNotify (S6-05)", () => {
  it("skips notify when user missing", async () => {
    const prisma = {
      user: { findUnique: vi.fn().mockResolvedValue(null) },
      course: { findUnique: vi.fn().mockResolvedValue({ id: "c1", title: "Course" }) },
    } as unknown as PrismaClient;

    const result = await issueCertificateAndNotify(prisma, null, allowlist, {
      userId: "missing",
      courseId: "c1",
    });
    expect(result.notify).toEqual({ status: "skipped", reason: "not_found" });
  });

  it("sends remedial SMS when not eligible (AS-09b)", async () => {
    const outboxRow = {
      id: "outbox-1",
      msisdn: "+254711000001",
      channel: "sms",
      body: "remedial",
      templateId: "gran_certificate_remedial_v1",
      status: "pending",
      attempts: 0,
      idempotencyKey: "cert-remedial:user-1:course-1:sms",
    };
    const create = vi.fn().mockResolvedValue(outboxRow);
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "user-1",
          msisdn: "+254711000001",
          fullName: "Jane Farmer",
          whatsappOptedIn: false,
        }),
      },
      course: {
        findUnique: vi.fn().mockResolvedValue({
          id: "course-1",
          title: "Commercial Avocado Farming",
        }),
      },
      lessonLog: { count: vi.fn().mockResolvedValue(0) },
      quizAttempt: { findMany: vi.fn().mockResolvedValue([]) },
      assignment: { count: vi.fn().mockResolvedValue(0) },
      certificate: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn() },
      notificationOutbox: {
        create,
        findUnique: vi.fn().mockResolvedValue(outboxRow),
        update: vi.fn().mockResolvedValue({ ...outboxRow, status: "sent" }),
      },
      notificationDlq: { create: vi.fn() },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
    } as unknown as PrismaClient;

    const smsAdapter = {
      send: vi.fn().mockResolvedValue({ providerMessageId: "m1", status: "sent" }),
    } as unknown as SmsAdapter;

    const result = await issueCertificateAndNotify(prisma, smsAdapter, allowlist, {
      userId: "user-1",
      courseId: "course-1",
    });

    expect(result.issue.status).toBe("not_eligible");
    expect(result.notify?.status).toBe("sent");
    if (result.notify?.status === "sent") {
      expect(result.notify.templateId).toBe("gran_certificate_remedial_v1");
    }
  });

  it("issues and sends delivery SMS when eligible (AS-09)", async () => {
    const outboxRow = {
      id: "outbox-2",
      msisdn: "+254711000001",
      channel: "sms",
      body: "congrats",
      templateId: "gran_certificate_delivery_v1",
      status: "pending",
      attempts: 0,
      idempotencyKey: "cert-delivery:user-1:course-1:sms",
    };
    const create = vi.fn().mockResolvedValue(outboxRow);
    const storage: CertificateStorage = {
      put: vi.fn().mockResolvedValue({ url: "file:///tmp/cert.pdf" }),
    };
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "user-1",
          msisdn: "+254711000001",
          fullName: "Jane Farmer",
          whatsappOptedIn: false,
        }),
      },
      course: {
        findUnique: vi.fn().mockResolvedValue({
          id: "course-1",
          title: "Commercial Avocado Farming",
        }),
      },
      lessonLog: {
        count: vi.fn().mockResolvedValueOnce(50).mockResolvedValueOnce(40),
      },
      quizAttempt: {
        findMany: vi
          .fn()
          .mockResolvedValueOnce(Array.from({ length: 10 }, (_, i) => ({ quizId: `q-${i + 1}` })))
          .mockResolvedValueOnce(Array.from({ length: 7 }, (_, i) => ({ quizId: `q-${i + 1}` }))),
      },
      assignment: { count: vi.fn().mockResolvedValue(7) },
      certificate: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }) => ({
          id: "cert-1",
          createdAt: new Date(),
          ...data,
        })),
      },
      notificationOutbox: {
        create,
        findUnique: vi.fn().mockResolvedValue(outboxRow),
        update: vi.fn().mockResolvedValue({ ...outboxRow, status: "sent" }),
      },
      notificationDlq: { create: vi.fn() },
      auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
    } as unknown as PrismaClient;

    const smsAdapter = {
      send: vi.fn().mockResolvedValue({ providerMessageId: "m2", status: "sent" }),
    } as unknown as SmsAdapter;

    const result = await issueCertificateAndNotify(
      prisma,
      smsAdapter,
      allowlist,
      { userId: "user-1", courseId: "course-1" },
      { storage }
    );

    expect(result.issue.status).toBe("issued");
    expect(result.notify?.status).toBe("sent");
    if (result.notify?.status === "sent") {
      expect(result.notify.templateId).toBe("gran_certificate_delivery_v1");
    }
    expect(storage.put).toHaveBeenCalled();
  });
});
