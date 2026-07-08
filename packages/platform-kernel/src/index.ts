export type Channel = "ussd" | "whatsapp" | "sms";

export interface CorrelationContext {
  correlationId: string;
}

export {
  AppError,
  ConflictError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from "./errors.js";
export { normalizeMsisdn, isValidMsisdn } from "./msisdn.js";
export {
  JwtService,
  type AuthTokenPayload,
  type AuthTokenResult,
  type TokenPurpose,
} from "./auth/jwt-service.js";
export { OtpService, type OtpSendResult } from "./otp/otp-service.js";
export { MemoryOtpStore, RedisOtpStore, type OtpStore } from "./otp/otp-store.js";
export { createOtpService } from "./otp/create-otp-service.js";
export { IdentityService } from "./identity/identity-service.js";
export {
  sendOtpSchema,
  verifyOtpSchema,
  registerUserSchema,
  type RegisterUserInput,
  type UserDto,
} from "./identity/schemas.js";
