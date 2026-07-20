import type { Channel } from "@godai/platform-kernel";

export type { AfricasTalkingUssdPayload } from "./ussd/africas-talking-adapter.js";
export {
  AfricasTalkingUssdAdapter,
  createAfricasTalkingUssdAdapter,
  parseAfricasTalkingUssdPayload,
} from "./ussd/africas-talking-adapter.js";
export type { SmsAdapter, SmsSendRequest, SmsSendResult } from "./sms/sms-adapter.js";
export { VASPRO_SMS_PROVIDER_ID } from "./sms/sms-adapter.js";
export type { VasproSmsAdapterOptions } from "./sms/vaspro-adapter.js";
export {
  VasproSmsAdapter,
  createVasproSmsAdapter,
  toVasproRecipient,
} from "./sms/vaspro-adapter.js";
export type {
  UssdFlow,
  UssdSessionContext,
  UssdSessionState,
  UssdSessionStore,
} from "./ussd/ussd-session-store.js";
export {
  createUssdSessionStore,
  MemoryUssdSessionStore,
  RedisUssdSessionStore,
  USSD_MENU_VERSION,
  USSD_SESSION_TTL_SECONDS,
} from "./ussd/ussd-session-store.js";
export { parseUssdInput } from "./ussd/ussd-input.js";
export type {
  UssdEngineOptions,
  UssdEntryResolver,
  UssdFlowHandler,
  UssdHandlerContext,
  UssdHandlerResult,
} from "./ussd/ussd-engine.js";
export {
  createRegistrationEntryResolver,
  MAX_INVALID_RETRIES,
  UssdEngine,
} from "./ussd/ussd-engine.js";
export {
  createUssdEntryResolver,
  ENROLMENT_COMING_SOON_MESSAGE,
  firstNameFrom,
  type UssdUserLookup,
} from "./ussd/ussd-entry-resolver.js";
export { RegisteredPlaceholderHandler } from "./ussd/registered-placeholder-handler.js";
export {
  assertPromptWithinLimit,
  createInitialRegistrationSession,
  RegistrationUssdHandler,
} from "./ussd/registration/registration-handler.js";
export {
  createInitialEnrolmentSession,
  EnrolmentUssdHandler,
} from "./ussd/enrolment/enrolment-handler.js";
export {
  ALREADY_ENROLLED_MESSAGE,
  ENROLMENT_SUCCESS_MESSAGE,
  enrolmentSuccessMessage,
  NO_COURSES_MESSAGE,
} from "./ussd/enrolment/enrolment-prompts.js";
export {
  UssdEnrolmentError,
  type UssdActiveEnrolmentSummary,
  type UssdCatalogCategory,
  type UssdCatalogCourse,
  type UssdCatalogCourseDetail,
  type UssdEnrolmentCatalogPort,
  type UssdEnrolmentErrorCode,
  type UssdEnrolmentLookup,
  type UssdEnrolmentServicePort,
} from "./ussd/enrolment/enrolment-ports.js";
export {
  createMainMenuSession,
  formatMainMenuPrompt,
  MainMenuUssdHandler,
} from "./ussd/main-menu/main-menu-handler.js";
export {
  createLessonSession,
  formatLessonPage,
  formatLessonPageHeader,
  lessonWeekDayLabel,
  ussdLessonBodyCharBudget,
  NAV_LAST,
  NAV_MID,
} from "./ussd/lesson/lesson-session.js";
export { LessonUssdHandler } from "./ussd/lesson/lesson-handler.js";
export type { UssdLessonPort, UssdTodaysLesson } from "./ussd/lesson/lesson-ports.js";
export { QuizUssdHandler } from "./ussd/quiz/quiz-handler.js";
export {
  choiceToLabel,
  createQuizSession,
  formatQuizIntro,
  formatQuizLocked,
  formatQuizQuestion,
  formatQuizResult,
} from "./ussd/quiz/quiz-session.js";
export type {
  UssdQuizLookupResult,
  UssdQuizPort,
  UssdQuizQuestionView,
  UssdQuizReady,
  UssdQuizSubmitResult,
} from "./ussd/quiz/quiz-ports.js";
export { ProgressUssdHandler } from "./ussd/progress/progress-handler.js";
export { createProgressSession, formatProgressScreen } from "./ussd/progress/progress-session.js";
export type {
  UssdProgressLookup,
  UssdProgressPort,
  UssdProgressSummary,
} from "./ussd/progress/progress-ports.js";
export { CertificatesUssdHandler } from "./ussd/certificates/certificate-handler.js";
export {
  createCertificateSession,
  formatCertificateEmptyScreen,
  formatCertificateScreen,
  formatCertIssuedDate,
  USSD_CERTIFICATE_DISCLAIMER,
} from "./ussd/certificates/certificate-session.js";
export type {
  UssdCertificateLookup,
  UssdCertificatePort,
  UssdCertificateSummary,
} from "./ussd/certificates/certificate-ports.js";
export {
  createPausedSession,
  formatPausedPrompt,
  PausedUssdHandler,
} from "./ussd/paused/paused-handler.js";
export type {
  UssdRegistrationIdentityPort,
  UssdRegistrationPayload,
} from "./ussd/registration/registration-identity-port.js";
export {
  UssdRegistrationError,
  type UssdRegistrationErrorCode,
} from "./ussd/registration/registration-identity-port.js";
export {
  DECLINE_MESSAGE,
  SCREEN1_PROMPT,
  SCREEN2_PROMPT,
  SCREEN3_PROMPT,
  SCREEN4_COUNTY_PROMPT,
  SCREEN5_SUBCOUNTY_PROMPT,
  SCREEN6_WARD_PROMPT,
  SCREEN7_USER_TYPE_PROMPT,
  SCREEN8_CHANNEL_PROMPT,
  SCREEN9_OTP_PROMPT,
  SCREEN10_SUCCESS_MESSAGE,
  DUPLICATE_MSISDN_MESSAGE,
  USER_TYPE_BY_OPTION,
  REGISTRATION_CHANNEL_USSD,
  USSD_MAX_PROMPT_CHARS,
} from "./ussd/registration/prompts.js";

export type { InboundMessage, InboundMedia, InboundMediaKind } from "./whatsapp/inbound-message.js";
export {
  META_WHATSAPP_PROVIDER_ID,
  WASENDER_WHATSAPP_PROVIDER_ID,
} from "./whatsapp/inbound-message.js";
export type {
  WhatsAppSendRequest,
  WhatsAppSendResult,
  WhatsAppSender,
} from "./whatsapp/whatsapp-sender.js";
export type { MetaWhatsAppAdapterOptions } from "./whatsapp/meta-adapter.js";
export {
  MetaWhatsAppAdapter,
  createMetaWhatsAppAdapter,
  sampleMetaTextWebhook,
  sampleMetaMediaWebhook,
} from "./whatsapp/meta-adapter.js";
export {
  downloadMetaMedia,
  type DownloadMetaMediaOptions,
  type MetaMediaDownloadResult,
} from "./whatsapp/meta-media.js";
export {
  downloadUrlMedia,
  type DownloadUrlMediaOptions,
  type UrlMediaDownloadResult,
} from "./whatsapp/wasender-media.js";
export type {
  MetaTemplateSendInput,
  MetaTemplateSendResult,
  MetaWhatsAppSenderOptions,
} from "./whatsapp/meta-send.js";
export {
  MetaWhatsAppSender,
  createMetaWhatsAppSender,
  normalizeWhatsAppTo,
} from "./whatsapp/meta-send.js";
export type {
  WasenderSendClient,
  WasenderWhatsAppSenderOptions,
} from "./whatsapp/wasender-send.js";
export {
  WasenderWhatsAppSender,
  createWasenderWhatsAppSender,
  resolveWasenderText,
} from "./whatsapp/wasender-send.js";
export type { WasenderWhatsAppAdapterOptions } from "./whatsapp/wasender-adapter.js";
export {
  WasenderWhatsAppAdapter,
  createWasenderWhatsAppAdapter,
  extractTextFromMessageContent,
  extractMediaFromMessageContent,
  inboundFromWasenderEvent,
  jidToMsisdn,
  mapWasenderMessageEntry,
  sampleWasenderTextWebhook,
} from "./whatsapp/wasender-adapter.js";

export interface OutboundMessage {
  idempotencyKey: string;
  msisdn: string;
  channel: Channel;
  body: string;
  templateId?: string;
  templateParams?: Record<string, string>;
  priority: "transactional" | "bulk";
  correlationId: string;
}

export interface SendResult {
  providerMessageId: string;
  status: "queued" | "sent" | "failed";
}

export interface ChannelGateway {
  send(request: OutboundMessage): Promise<SendResult>;
}

export interface UssdInbound {
  sessionId: string;
  msisdn: string;
  text: string;
  serviceCode: string;
}

export interface UssdOutbound {
  message: string;
  continueSession: boolean;
}

export interface UssdAdapter {
  parseInbound(raw: unknown): UssdInbound;
  formatOutbound(response: UssdOutbound): unknown;
}
