export type Channel = "ussd" | "whatsapp" | "sms";

export interface CorrelationContext {
  correlationId: string;
}

export {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from "./errors.js";
export { normalizeMsisdn, isValidMsisdn } from "./msisdn.js";
export {
  ADMIN_ROLE,
  FIELD_AGENT_ROLE,
  JwtService,
  isAdminRole,
  isConsoleRole,
  isFieldAgentRole,
  isUserRole,
  type AuthTokenPayload,
  type AuthTokenResult,
  type TokenPurpose,
  type UserRole,
} from "./auth/jwt-service.js";
export { OtpService, type OtpSendResult, type OtpIssuedHandler } from "./otp/otp-service.js";
export { MemoryOtpStore, RedisOtpStore, type OtpStore } from "./otp/otp-store.js";
export { createOtpService } from "./otp/create-otp-service.js";
export { IdentityService, type UserRegisteredHandler } from "./identity/identity-service.js";
export { CONSENT_POLICY_VERSION } from "./consent/policy-version.js";
export {
  createNationalIdCrypto,
  deriveNationalIdKey,
  DEV_NATIONAL_ID_KEY,
  AesGcmNationalIdCrypto,
  type NationalIdCrypto,
} from "./pii/national-id-crypto.js";
export {
  sendOtpSchema,
  verifyOtpSchema,
  registerUserSchema,
  type RegisterUserInput,
  type UserDto,
} from "./identity/schemas.js";
export {
  formatCountyCode,
  formatLocationLabel,
  normalizeLocationName,
  normalizeLocationSearchTerm,
} from "./locations/location-normalize.js";
export {
  LOCATION_BROWSE_PAGE_SIZE,
  LOCATION_MAX_SEARCH_LENGTH,
  LOCATION_MAX_SEARCH_RESULTS,
  LOCATION_MIN_SEARCH_LENGTH,
  LocationSearchService,
  parseCountyNumberInput,
  type LocationDataSource,
  type LocationMatch,
  type LocationRecord,
  type LocationSearchKind,
  type LocationSearchResult,
} from "./locations/location-search-service.js";
export { PrismaLocationDataSource } from "./locations/prisma-location-data-source.js";
export type {
  EnqueueOptions,
  JobEnvelope,
  JobProcessor,
  JobQueue,
  JobWorkerHandle,
  ProcessOptions,
} from "./queue/job-queue.js";
export {
  DOMAIN_EVENT_TYPES,
  publishDomainEvent,
  type DomainEventEnvelope,
  type DomainEventProducer,
  type DomainEventType,
  type PublishDomainEventInput,
} from "./events/publish-domain-event.js";
export type { LlmClient, LlmCompletionInput, LlmCompletionResult } from "./llm/llm-client.js";
