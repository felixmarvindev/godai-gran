import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { DOMAIN_EVENT_TYPES, publishDomainEvent } from "./publish-domain-event.js";

describe("publishDomainEvent (S8-08)", () => {
  it("persists envelope to audit_events with correlation id", async () => {
    const create = vi.fn().mockResolvedValue({ id: "audit-1" });
    const prisma = { auditEvent: { create } } as unknown as PrismaClient;

    const envelope = await publishDomainEvent(prisma, {
      eventType: DOMAIN_EVENT_TYPES.USER_REGISTERED,
      producer: "kernel",
      payload: {
        userId: "user-1",
        msisdn: "+254711000001",
        userType: "smallholder",
        registrationChannel: "ussd",
      },
      correlationId: "corr-1",
      actorId: "user-1",
      resourceType: "user",
      resourceId: "user-1",
    });

    expect(envelope.eventType).toBe("kernel.user.registered");
    expect(envelope.correlationId).toBe("corr-1");
    expect(envelope.eventVersion).toBe(1);
    expect(envelope.producer).toBe("kernel");
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: "kernel.user.registered",
        actorId: "user-1",
        actorType: "user",
        resourceType: "user",
        resourceId: "user-1",
        correlationId: "corr-1",
        payloadJson: expect.objectContaining({
          eventType: "kernel.user.registered",
          correlationId: "corr-1",
          payload: expect.objectContaining({ userId: "user-1" }),
        }),
      }),
    });
  });
});
