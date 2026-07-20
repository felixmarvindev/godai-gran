import { randomUUID } from "node:crypto";
import express from "express";
import {
  createAfricasTalkingUssdAdapter,
  createMetaWhatsAppAdapter,
  createMetaWhatsAppSender,
  createVasproSmsAdapter,
  createWasenderWhatsAppAdapter,
  createWasenderWhatsAppSender,
  type SmsAdapter,
  type WasenderWhatsAppAdapter,
  type WhatsAppSender,
} from "@godai/channels";
import {
  createOtpService,
  createNationalIdCrypto,
  DEV_NATIONAL_ID_KEY,
  IdentityService,
  JwtService,
} from "@godai/platform-kernel";
import {
  CourseRepository,
  EnrolmentRepository,
  EnrolmentService,
  InboundKeywordHandler,
  RemediationService,
  cancelPendingLessonReminder,
  createMediaStorage,
  type EnrolmentCreatedEvent,
} from "@godai/gran";
import { notifyRetestUnlocked } from "./notifications/week-blocked.js";
import { loadEnv, type Env } from "./env.js";
import { prisma } from "./prisma.js";
import { errorHandler } from "./middleware/error-handler.js";
import { createDomainEventPublisher } from "./events/domain-event-publisher.js";
import { emitLessonCompletedFromLog } from "./events/emit-lesson-completed.js";
import { createAuthRouter } from "./routes/auth.js";
import { createUsersRouter } from "./routes/users.js";
import { createEnrolmentsRouter } from "./routes/enrolments.js";
import { createUssdWebhooksRouter } from "./routes/webhooks-ussd.js";
import { createWhatsAppWebhooksRouter } from "./routes/webhooks-whatsapp.js";
import { createUssdEngine } from "./ussd/create-ussd-engine.js";
import type { UssdEngine } from "@godai/channels";
import {
  createPrismaAssignmentDonePort,
  createPrismaCertKeywordPort,
  createPrismaEnrolmentPausePort,
  createPrismaKeywordUserLookup,
  createPrismaLessonLogPort,
  createPrismaProgressKeywordPort,
  createPrismaQuizKeywordPort,
} from "./whatsapp/keyword-ports.js";

import { createAdminLessonsRouter } from "./routes/admin-lessons.js";
import { createOpenAiCompatibleLlmClient } from "./content/openai-compatible-llm.js";
import { DEFAULT_COURSE_OVERVIEW } from "./content/course-context.js";
import { createAdminAssignmentsRouter } from "./routes/admin-assignments.js";
import { createAdminQuizzesRouter } from "./routes/admin-quizzes.js";
import { createAdminUsersRouter } from "./routes/admin-users.js";
import { createAdminTutorRouter } from "./routes/admin-tutor.js";
import { createAdminRiskQueueRouter } from "./routes/admin-risk-queue.js";
import { createAdminAgentLearnersRouter } from "./routes/admin-agent-learners.js";
import { createConsoleAssistedRegisterRouter } from "./routes/console-assisted-register.js";
import { createAdminUnitEconomicsRouter } from "./routes/admin-unit-economics.js";
import { createAdminCertificateVerificationsRouter } from "./routes/admin-certificate-verifications.js";
import { parseChannelCostRates } from "./admin/unit-economics.js";
import { createAdminOutboxRouter } from "./routes/admin-outbox.js";
import { createCertificatesRouter } from "./routes/certificates.js";
import { createSmsNotificationHooks } from "./notifications/sms-hooks.js";
import { parseSmsAllowlist } from "./notifications/sms-allowlist.js";
import { startLessonScheduler } from "./scheduler/start-lesson-scheduler.js";
import { createTutorBetaConfigFromEnv, GranTutorService } from "./tutor/gran-tutor-service.js";

export interface CreateAppOptions {
  ussdEngine?: UssdEngine;
  smsAdapter?: SmsAdapter | null;
  /** When false, never start lesson cron (tests). Default: start if LESSON_CRON_ENABLED. */
  startLessonCron?: boolean;
}

function createSmsAdapterFromEnv(env: Env): SmsAdapter | null {
  if (!env.VASPRO_API_KEY) {
    return null;
  }
  return createVasproSmsAdapter({
    apiKey: env.VASPRO_API_KEY,
    baseUrl: env.VASPRO_API_URL,
    senderId: env.VASPRO_SENDER_ID,
    callbackUrl: env.VASPRO_CALLBACK_URL,
  });
}

function createWhatsAppSenderFromEnv(env: Env): WhatsAppSender | null {
  const provider = env.WHATSAPP_PROVIDER ?? "wasender";
  if (provider === "meta") {
    if (!env.META_WHATSAPP_TOKEN || !env.META_PHONE_NUMBER_ID) {
      return null;
    }
    return createMetaWhatsAppSender({
      accessToken: env.META_WHATSAPP_TOKEN,
      phoneNumberId: env.META_PHONE_NUMBER_ID,
      graphApiVersion: env.META_GRAPH_API_VERSION,
    });
  }
  if (!env.WASENDER_API_KEY) {
    return null;
  }
  return createWasenderWhatsAppSender({
    apiKey: env.WASENDER_API_KEY,
    baseUrl: env.WASENDER_BASE_URL,
  });
}

function createWasenderAdapterFromEnv(env: Env): WasenderWhatsAppAdapter | null {
  if (!env.WASENDER_WEBHOOK_SECRET) {
    return null;
  }
  return createWasenderWhatsAppAdapter({
    apiKey: env.WASENDER_API_KEY,
    webhookSecret: env.WASENDER_WEBHOOK_SECRET,
    baseUrl: env.WASENDER_BASE_URL,
  });
}

export function createApp(envOverride?: Partial<Env>, options?: CreateAppOptions) {
  const baseEnv = loadEnv();
  const env = { ...baseEnv, ...envOverride };
  const smsAdapter =
    options?.smsAdapter !== undefined ? options.smsAdapter : createSmsAdapterFromEnv(env);
  const whatsappSender = createWhatsAppSenderFromEnv(env);
  const allowlistPolicy = {
    nodeEnv: env.NODE_ENV,
    allowlist: parseSmsAllowlist(env.SMS_ALLOWLIST),
  };
  const smsHooks = createSmsNotificationHooks(prisma, smsAdapter, allowlistPolicy);
  const domainEvents = createDomainEventPublisher(prisma);

  const jwtService = new JwtService(env.JWT_SECRET);
  const otpService = createOtpService(env.REDIS_URL, env.NODE_ENV, (msisdn, code) =>
    smsHooks.onOtpIssued(msisdn, code)
  );
  const nationalIdKey =
    env.NATIONAL_ID_KEY ?? (env.NODE_ENV === "production" ? undefined : DEV_NATIONAL_ID_KEY);
  if (!nationalIdKey) {
    throw new Error("NATIONAL_ID_KEY is required in production");
  }
  const nationalIdCrypto = createNationalIdCrypto(nationalIdKey);
  const identity = new IdentityService(
    prisma,
    otpService,
    jwtService,
    nationalIdCrypto,
    async (user) => {
      await domainEvents.userRegistered(user);
      await smsHooks.onRegistrationComplete({
        id: user.id,
        msisdn: user.msisdn,
        fullName: user.fullName,
        userType: user.userType,
      });
    }
  );
  const courseRepository = new CourseRepository(prisma);
  const enrolmentRepository = new EnrolmentRepository(prisma);
  const onEnrolmentCreated = async (event: EnrolmentCreatedEvent) => {
    await domainEvents.enrolmentCreated(event);
    await smsHooks.onEnrolmentCreated(event);
  };
  const enrolmentService = new EnrolmentService(
    courseRepository,
    enrolmentRepository,
    onEnrolmentCreated
  );
  const ussdEngine =
    options?.ussdEngine ??
    createUssdEngine({
      prisma,
      identity,
      redisUrl: env.REDIS_URL,
      onEnrolmentCreated,
      smsAdapter,
      allowlistPolicy,
      whatsappSender,
      domainEvents,
    });

  const app = express();
  app.use(
    express.json({
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  app.use((req, res, next) => {
    const correlationId = (req.header("x-correlation-id") as string | undefined) ?? randomUUID();
    res.setHeader("x-correlation-id", correlationId);
    next();
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  const metaWhatsApp = createMetaWhatsAppAdapter({
    verifyToken: env.META_VERIFY_TOKEN,
    appSecret: env.META_APP_SECRET,
  });
  const wasenderAdapter = createWasenderAdapterFromEnv(env);

  const pausePort = createPrismaEnrolmentPausePort(prisma);
  const remediationService = new RemediationService(prisma);
  const llmClient = env.LLM_API_KEY
    ? createOpenAiCompatibleLlmClient({
        apiKey: env.LLM_API_KEY,
        baseUrl: env.LLM_BASE_URL,
        model: env.LLM_MODEL,
        providerName: env.LLM_PROVIDER,
      })
    : null;
  const tutorConfig = createTutorBetaConfigFromEnv(env);
  const tutorService = new GranTutorService(prisma, llmClient, tutorConfig);
  const keywordHandler = new InboundKeywordHandler(
    createPrismaKeywordUserLookup(prisma),
    createPrismaLessonLogPort(prisma),
    {
      async pauseActive(userId) {
        const ok = await pausePort.pauseActive(userId);
        if (ok) {
          await smsHooks.onLessonsPaused(userId);
        }
        return ok;
      },
      async resumePaused(userId) {
        const ok = await pausePort.resumePaused(userId);
        if (ok) {
          await smsHooks.onLessonsResumed(userId);
        }
        return ok;
      },
    },
    async (event) => {
      await cancelPendingLessonReminder(event);
      await emitLessonCompletedFromLog(prisma, domainEvents, event);
      const recap = await remediationService.recordRecapConfirm(event.userId, event.lessonId);
      if (recap?.unlocked) {
        await notifyRetestUnlocked(
          prisma,
          smsAdapter,
          allowlistPolicy,
          {
            userId: event.userId,
            quizId: recap.plan.quizId,
            weekNumber: recap.plan.weekNumber,
          },
          { whatsappSender }
        );
      }
    },
    createPrismaQuizKeywordPort(prisma),
    createPrismaProgressKeywordPort(prisma),
    createPrismaAssignmentDonePort(prisma),
    createPrismaCertKeywordPort(prisma),
    {
      tryAnswer: (msisdn, question) => tutorService.tryAnswer(msisdn, question),
    }
  );

  const v1 = express.Router();
  v1.use("/auth", createAuthRouter(identity));
  v1.use("/users", createUsersRouter(identity, jwtService));
  v1.use("/enrolments", createEnrolmentsRouter(enrolmentService, jwtService));
  v1.use(
    "/certificates",
    createCertificatesRouter({
      prisma,
      jwtService,
      smsAdapter,
      allowlistPolicy,
      whatsappSender,
    })
  );
  v1.use(
    "/admin/lessons",
    createAdminLessonsRouter({
      prisma,
      jwtService,
      smsAdapter,
      allowlistPolicy,
      nodeEnv: env.NODE_ENV,
      dispatchKey: env.LESSON_DISPATCH_KEY,
      whatsappSender,
      llmClient,
      courseOverview: DEFAULT_COURSE_OVERVIEW,
    })
  );
  v1.use(
    "/admin/assignments",
    createAdminAssignmentsRouter({
      prisma,
      jwtService,
      nodeEnv: env.NODE_ENV,
      dispatchKey: env.LESSON_DISPATCH_KEY,
    })
  );
  v1.use(
    "/admin/quizzes",
    createAdminQuizzesRouter({
      prisma,
      jwtService,
      nodeEnv: env.NODE_ENV,
      dispatchKey: env.LESSON_DISPATCH_KEY,
      smsAdapter,
      allowlistPolicy,
      whatsappSender,
      llmClient,
      courseOverview: DEFAULT_COURSE_OVERVIEW,
    })
  );
  v1.use(
    "/admin/users",
    createAdminUsersRouter({
      prisma,
      jwtService,
      identity,
      nodeEnv: env.NODE_ENV,
      dispatchKey: env.LESSON_DISPATCH_KEY,
      tutorConfig,
    })
  );
  v1.use(
    "/admin/tutor",
    createAdminTutorRouter({
      prisma,
      jwtService,
      nodeEnv: env.NODE_ENV,
      dispatchKey: env.LESSON_DISPATCH_KEY,
      tutorConfig,
    })
  );
  v1.use(
    "/console",
    createConsoleAssistedRegisterRouter({
      prisma,
      jwtService,
      identity,
      enrolmentService,
      nodeEnv: env.NODE_ENV,
      dispatchKey: env.LESSON_DISPATCH_KEY,
    })
  );
  v1.use(
    "/admin/agent-learners",
    createAdminAgentLearnersRouter({
      prisma,
      jwtService,
      nodeEnv: env.NODE_ENV,
      dispatchKey: env.LESSON_DISPATCH_KEY,
    })
  );
  v1.use(
    "/admin/risk-queue",
    createAdminRiskQueueRouter({
      prisma,
      jwtService,
      nodeEnv: env.NODE_ENV,
      dispatchKey: env.LESSON_DISPATCH_KEY,
    })
  );
  v1.use(
    "/admin/unit-economics",
    createAdminUnitEconomicsRouter({
      prisma,
      jwtService,
      nodeEnv: env.NODE_ENV,
      dispatchKey: env.LESSON_DISPATCH_KEY,
      rates: parseChannelCostRates({
        COST_WA_KES: env.COST_WA_KES,
        COST_SMS_KES: env.COST_SMS_KES,
        COST_USSD_SESSION_KES: env.COST_USSD_SESSION_KES,
      }),
    })
  );
  v1.use(
    "/admin/certificate-verifications",
    createAdminCertificateVerificationsRouter({
      prisma,
      jwtService,
      nodeEnv: env.NODE_ENV,
      dispatchKey: env.LESSON_DISPATCH_KEY,
    })
  );
  v1.use(
    "/admin/outbox",
    createAdminOutboxRouter({
      prisma,
      jwtService,
      nodeEnv: env.NODE_ENV,
      dispatchKey: env.LESSON_DISPATCH_KEY,
      smsAdapter,
      allowlistPolicy,
      whatsappSender,
    })
  );
  v1.use("/webhooks/ussd", createUssdWebhooksRouter(ussdEngine, createAfricasTalkingUssdAdapter()));
  v1.use(
    "/webhooks/whatsapp",
    createWhatsAppWebhooksRouter({
      metaAdapter: metaWhatsApp,
      wasenderAdapter,
      whatsappSender,
      prisma,
      keywordHandler,
      mediaStorage: createMediaStorage(env),
      metaAccessToken: env.META_WHATSAPP_TOKEN,
      metaGraphApiVersion: env.META_GRAPH_API_VERSION,
      wasenderApiKey: env.WASENDER_API_KEY,
      mediaMaxBytes: env.MEDIA_MAX_BYTES ? Number.parseInt(env.MEDIA_MAX_BYTES, 10) : undefined,
    })
  );
  app.use("/v1", v1);

  app.use(errorHandler);

  if (options?.startLessonCron !== false && env.NODE_ENV !== "test") {
    startLessonScheduler({
      env,
      prisma,
      smsAdapter,
      allowlistPolicy,
      whatsappSender,
    });
  }

  return app;
}
