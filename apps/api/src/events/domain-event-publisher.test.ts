import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createDomainEventPublisher } from "./domain-event-publisher.js";

describe("createDomainEventPublisher (S8-08)", () => {
  it("publishes each catalog event type", async () => {
    const create = vi.fn().mockResolvedValue({ id: "a1" });
    const prisma = { auditEvent: { create } } as unknown as PrismaClient;
    const events = createDomainEventPublisher(prisma);

    await events.userRegistered({
      id: "u1",
      msisdn: "+254711000001",
      userType: "smallholder",
      registrationChannel: "ussd",
    });
    await events.enrolmentCreated({
      enrolmentId: "e1",
      userId: "u1",
      courseId: "c1",
      courseTitle: "Avocado",
    });
    await events.lessonCompleted({
      userId: "u1",
      lessonId: "l1",
      weekNumber: 1,
      channel: "ussd",
    });
    await events.quizPassed({
      userId: "u1",
      quizId: "q1",
      weekNumber: 1,
      score: 4,
      maxScore: 5,
    });
    await events.certificateIssued({
      certificateId: "cert-1",
      userId: "u1",
      courseId: "c1",
      certificateCode: "GRAN-AVO-2026-XXXX",
      issuedAt: new Date("2026-07-19T00:00:00.000Z"),
    });
    await events.messageDelivered({
      outboxId: "ob-1",
      msisdn: "+254711000001",
      channel: "sms",
      providerMessageId: "m1",
    });

    expect(create).toHaveBeenCalledTimes(6);
    const actions = create.mock.calls.map((c: [{ data: { action: string } }]) => c[0].data.action);
    expect(actions).toEqual([
      "kernel.user.registered",
      "gran.enrolment.created",
      "gran.lesson.completed",
      "gran.quiz.passed",
      "gran.certificate.issued",
      "channels.message.delivered",
    ]);
  });
});
