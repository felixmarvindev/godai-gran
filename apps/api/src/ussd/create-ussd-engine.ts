import type { PrismaClient } from "@prisma/client";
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

export interface CreateUssdEngineOptions {
  prisma: PrismaClient;
  identity: IdentityService;
  redisUrl?: string;
  onEnrolmentCreated?: EnrolmentCreatedHandler;
}

export function createUssdEngine(options: CreateUssdEngineOptions): UssdEngine {
  const sessions = createUssdSessionStore(options.redisUrl);
  const locations = new LocationSearchService(new PrismaLocationDataSource(options.prisma));
  const enrolmentLookup = createUssdEnrolmentLookup(options.prisma);
  const lessonPort = createUssdLessonPort(options.prisma);
  const entryResolver = createUssdEntryResolver(
    createIdentityUssdUserLookup(options.identity),
    enrolmentLookup
  );
  const registrationIdentity = createUssdRegistrationIdentityPort(options.identity);

  return new UssdEngine({
    sessions,
    entryResolver,
    handlers: [
      new RegistrationUssdHandler(locations, registrationIdentity),
      new EnrolmentUssdHandler(
        createUssdEnrolmentCatalogPort(options.prisma),
        createUssdEnrolmentServicePort(options.prisma, options.onEnrolmentCreated)
      ),
      new MainMenuUssdHandler(lessonPort),
      new LessonUssdHandler(lessonPort),
      new PausedUssdHandler(enrolmentLookup),
    ],
  });
}
