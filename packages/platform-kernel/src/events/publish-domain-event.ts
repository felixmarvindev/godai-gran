import { randomUUID } from "node:crypto";
import type { ActorType, PrismaClient } from "@prisma/client";

export type DomainEventProducer = "kernel" | "gran" | "channels";

export const DOMAIN_EVENT_TYPES = {
  USER_REGISTERED: "kernel.user.registered",
  ENROLMENT_CREATED: "gran.enrolment.created",
  LESSON_COMPLETED: "gran.lesson.completed",
  QUIZ_PASSED: "gran.quiz.passed",
  CERTIFICATE_ISSUED: "gran.certificate.issued",
  CERTIFICATE_VERIFIED: "gran.certificate.verified",
  MESSAGE_DELIVERED: "channels.message.delivered",
} as const;

export type DomainEventType = (typeof DOMAIN_EVENT_TYPES)[keyof typeof DOMAIN_EVENT_TYPES];

export type DomainEventEnvelope<T extends Record<string, unknown> = Record<string, unknown>> = {
  eventId: string;
  eventType: DomainEventType | string;
  eventVersion: number;
  occurredAt: string;
  correlationId: string;
  producer: DomainEventProducer;
  payload: T;
};

export type PublishDomainEventInput<T extends Record<string, unknown> = Record<string, unknown>> = {
  eventType: DomainEventType | string;
  producer: DomainEventProducer;
  payload: T;
  correlationId?: string;
  eventVersion?: number;
  actorId?: string | null;
  actorType?: ActorType;
  resourceType: string;
  resourceId?: string | null;
  occurredAt?: Date;
};

/**
 * Persist a catalog domain event into audit_events (S8-08).
 * Full envelope is stored in payload_json; action = eventType for queryability.
 */
export async function publishDomainEvent<T extends Record<string, unknown>>(
  prisma: PrismaClient,
  input: PublishDomainEventInput<T>
): Promise<DomainEventEnvelope<T>> {
  const envelope: DomainEventEnvelope<T> = {
    eventId: randomUUID(),
    eventType: input.eventType,
    eventVersion: input.eventVersion ?? 1,
    occurredAt: (input.occurredAt ?? new Date()).toISOString(),
    correlationId: input.correlationId ?? randomUUID(),
    producer: input.producer,
    payload: input.payload,
  };

  await prisma.auditEvent.create({
    data: {
      actorId: input.actorId ?? null,
      actorType: input.actorType ?? (input.actorId ? "user" : "system"),
      action: envelope.eventType,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      payloadJson: envelope as unknown as object,
      correlationId: envelope.correlationId,
    },
  });

  return envelope;
}
