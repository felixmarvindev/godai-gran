import type { PrismaClient } from "@prisma/client";
import type { SmsAdapter, WhatsAppSender } from "@godai/channels";
import type { IdentityService } from "@godai/platform-kernel";
import { LocationSearchService, PrismaLocationDataSource } from "@godai/platform-kernel";
import type { EnrolmentCreatedHandler } from "@godai/gran";
import {
  createUssdEntryResolver,
  createUssdSessionStore,
  EnrolmentUssdHandler,
  LessonUssdHandler,
  MainMenuUssdHandler,
  PausedUssdHandler,
  ProgressUssdHandler,
  CertificatesUssdHandler,
  QuizUssdHandler,
  RegistrationUssdHandler,
  UssdEngine,
} from "@godai/channels";
import { createIdentityUssdUserLookup } from "./identity-user-lookup.js";
import { createUssdRegistrationIdentityPort } from "./registration-identity-port.js";
import {
  createUssdEnrolmentCatalogPort,
  createUssdEnrolmentLookup,
  createUssdEnrolmentServicePort,
} from "./enrolment-ports.js";
import { createUssdLessonPort } from "./lesson-ports.js";
import { createUssdQuizPort } from "./quiz-ports.js";
import { createUssdProgressPort } from "./progress-ports.js";
import { createUssdCertificatePort } from "./certificate-ports.js";
import { parseSmsAllowlist, type SmsAllowlistPolicy } from "../notifications/sms-allowlist.js";
import type { DomainEventPublisher } from "../events/domain-event-publisher.js";

export interface CreateUssdEngineOptions {
  prisma: PrismaClient;
  identity: IdentityService;
  redisUrl?: string;
  onEnrolmentCreated?: EnrolmentCreatedHandler;
  smsAdapter?: SmsAdapter | null;
  allowlistPolicy?: SmsAllowlistPolicy;
  whatsappSender?: WhatsAppSender | null;
  domainEvents?: DomainEventPublisher;
}

export function createUssdEngine(options: CreateUssdEngineOptions): UssdEngine {
  const sessions = createUssdSessionStore(options.redisUrl);
  const locations = new LocationSearchService(new PrismaLocationDataSource(options.prisma));
  const enrolmentLookup = createUssdEnrolmentLookup(options.prisma);
  const allowlistPolicy = options.allowlistPolicy ?? {
    nodeEnv: process.env.NODE_ENV ?? "development",
    allowlist: parseSmsAllowlist(process.env.SMS_ALLOWLIST),
  };
  const lessonPort = createUssdLessonPort(options.prisma, {
    domainEvents: options.domainEvents,
    smsAdapter: options.smsAdapter ?? null,
    allowlistPolicy,
    whatsappSender: options.whatsappSender ?? null,
  });
  const quizPort = createUssdQuizPort(options.prisma, {
    smsAdapter: options.smsAdapter ?? null,
    allowlistPolicy,
    whatsappSender: options.whatsappSender ?? null,
    domainEvents: options.domainEvents,
  });
  const progressPort = createUssdProgressPort(options.prisma);
  const certificatePort = createUssdCertificatePort(options.prisma);
  const entryResolver = createUssdEntryResolver(
    createIdentityUssdUserLookup(options.identity),
    enrolmentLookup
  );
  const registrationIdentity = createUssdRegistrationIdentityPort(options.identity);

  return new UssdEngine({
    sessions,
    entryResolver,
    onNewSession: async (event) => {
      try {
        await options.prisma.auditEvent.create({
          data: {
            actorType: "system",
            action: "ussd.session_started",
            resourceType: "ussd_session",
            resourceId: event.sessionId,
            payloadJson: {
              msisdn: event.msisdn,
              serviceCode: event.serviceCode,
            },
          },
        });
      } catch {
        // Best-effort metrics — never fail the USSD dial.
      }
    },
    handlers: [
      new RegistrationUssdHandler(locations, registrationIdentity),
      new EnrolmentUssdHandler(
        createUssdEnrolmentCatalogPort(options.prisma),
        createUssdEnrolmentServicePort(options.prisma, options.onEnrolmentCreated)
      ),
      new MainMenuUssdHandler(lessonPort, quizPort, progressPort, certificatePort),
      new LessonUssdHandler(lessonPort),
      new QuizUssdHandler(quizPort),
      new ProgressUssdHandler(),
      new CertificatesUssdHandler(),
      new PausedUssdHandler(enrolmentLookup),
    ],
  });
}
