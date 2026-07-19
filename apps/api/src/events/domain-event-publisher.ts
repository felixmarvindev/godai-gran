import type { PrismaClient } from "@prisma/client";
import {
  DOMAIN_EVENT_TYPES,
  publishDomainEvent,
  type DomainEventEnvelope,
} from "@godai/platform-kernel";

/**
 * Typed publishers for the Phase 1 domain-events catalog (S8-08).
 * SMS/notification side effects stay in sms-hooks — call both from composition root.
 */
export function createDomainEventPublisher(prisma: PrismaClient) {
  return {
    async userRegistered(
      user: {
        id: string;
        msisdn: string;
        userType: string;
        registrationChannel: string;
      },
      options?: { correlationId?: string }
    ): Promise<DomainEventEnvelope> {
      return publishDomainEvent(prisma, {
        eventType: DOMAIN_EVENT_TYPES.USER_REGISTERED,
        producer: "kernel",
        payload: {
          userId: user.id,
          msisdn: user.msisdn,
          userType: user.userType,
          registrationChannel: user.registrationChannel,
        },
        correlationId: options?.correlationId,
        actorId: user.id,
        resourceType: "user",
        resourceId: user.id,
      });
    },

    async enrolmentCreated(
      event: {
        enrolmentId: string;
        userId: string;
        courseId: string;
        courseTitle: string;
      },
      options?: { correlationId?: string }
    ): Promise<DomainEventEnvelope> {
      return publishDomainEvent(prisma, {
        eventType: DOMAIN_EVENT_TYPES.ENROLMENT_CREATED,
        producer: "gran",
        payload: {
          enrolmentId: event.enrolmentId,
          userId: event.userId,
          courseId: event.courseId,
          courseTitle: event.courseTitle,
        },
        correlationId: options?.correlationId,
        actorId: event.userId,
        resourceType: "enrolment",
        resourceId: event.enrolmentId,
      });
    },

    async lessonCompleted(
      event: {
        userId: string;
        lessonId: string;
        weekNumber: number;
        channel: string;
      },
      options?: { correlationId?: string }
    ): Promise<DomainEventEnvelope> {
      return publishDomainEvent(prisma, {
        eventType: DOMAIN_EVENT_TYPES.LESSON_COMPLETED,
        producer: "gran",
        payload: {
          userId: event.userId,
          lessonId: event.lessonId,
          weekNumber: event.weekNumber,
          channel: event.channel,
        },
        correlationId: options?.correlationId,
        actorId: event.userId,
        resourceType: "lesson",
        resourceId: event.lessonId,
      });
    },

    async quizPassed(
      event: {
        userId: string;
        quizId: string;
        weekNumber: number;
        score: number;
        maxScore: number;
      },
      options?: { correlationId?: string }
    ): Promise<DomainEventEnvelope> {
      return publishDomainEvent(prisma, {
        eventType: DOMAIN_EVENT_TYPES.QUIZ_PASSED,
        producer: "gran",
        payload: {
          userId: event.userId,
          quizId: event.quizId,
          weekNumber: event.weekNumber,
          score: event.score,
          maxScore: event.maxScore,
        },
        correlationId: options?.correlationId,
        actorId: event.userId,
        resourceType: "quiz",
        resourceId: event.quizId,
      });
    },

    async certificateIssued(
      event: {
        certificateId: string;
        userId: string;
        courseId: string;
        certificateCode: string;
        issuedAt: Date | string;
      },
      options?: { correlationId?: string }
    ): Promise<DomainEventEnvelope> {
      const issuedAt =
        typeof event.issuedAt === "string" ? event.issuedAt : event.issuedAt.toISOString();
      return publishDomainEvent(prisma, {
        eventType: DOMAIN_EVENT_TYPES.CERTIFICATE_ISSUED,
        producer: "gran",
        payload: {
          certificateId: event.certificateId,
          userId: event.userId,
          courseId: event.courseId,
          certificateCode: event.certificateCode,
          issuedAt,
        },
        correlationId: options?.correlationId,
        actorId: event.userId,
        resourceType: "certificate",
        resourceId: event.certificateId,
      });
    },

    async certificateVerified(
      event: {
        certificateCode: string;
        source: "api" | "page" | "qr";
        found: boolean;
        certificateId?: string;
        userId?: string;
        courseId?: string;
        signatureValid?: boolean | null;
      },
      options?: { correlationId?: string }
    ): Promise<DomainEventEnvelope> {
      return publishDomainEvent(prisma, {
        eventType: DOMAIN_EVENT_TYPES.CERTIFICATE_VERIFIED,
        producer: "gran",
        payload: {
          certificateCode: event.certificateCode,
          source: event.source,
          found: event.found,
          ...(event.certificateId ? { certificateId: event.certificateId } : {}),
          ...(event.userId ? { userId: event.userId } : {}),
          ...(event.courseId ? { courseId: event.courseId } : {}),
          signatureValid: event.signatureValid ?? null,
        },
        correlationId: options?.correlationId,
        actorType: "system",
        resourceType: "certificate",
        resourceId: event.certificateId ?? event.certificateCode,
      });
    },

    async messageDelivered(
      event: {
        outboxId: string;
        msisdn: string;
        channel: string;
        providerMessageId: string;
      },
      options?: { correlationId?: string }
    ): Promise<DomainEventEnvelope> {
      return publishDomainEvent(prisma, {
        eventType: DOMAIN_EVENT_TYPES.MESSAGE_DELIVERED,
        producer: "channels",
        payload: {
          outboxId: event.outboxId,
          msisdn: event.msisdn,
          channel: event.channel,
          providerMessageId: event.providerMessageId,
        },
        correlationId: options?.correlationId,
        actorType: "system",
        resourceType: "notification_outbox",
        resourceId: event.outboxId,
      });
    },
  };
}

export type DomainEventPublisher = ReturnType<typeof createDomainEventPublisher>;
