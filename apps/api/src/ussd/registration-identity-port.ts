import {
  ConflictError,
  RateLimitError,
  ValidationError,
  type IdentityService,
  type RegisterUserInput,
} from "@godai/platform-kernel";
import {
  DUPLICATE_MSISDN_MESSAGE,
  UssdRegistrationError,
  type UssdRegistrationIdentityPort,
  type UssdRegistrationPayload,
} from "@godai/channels";

function toRegisterInput(msisdn: string, payload: UssdRegistrationPayload): RegisterUserInput {
  return {
    msisdn,
    fullName: payload.fullName,
    nationalId: payload.nationalId,
    countyId: payload.countyId,
    subcountyId: payload.subcountyId,
    wardId: payload.wardId,
    userType: payload.userType,
    registrationChannel: payload.registrationChannel,
    whatsappOptedIn: payload.whatsappOptedIn,
  };
}

export function createUssdRegistrationIdentityPort(
  identity: IdentityService
): UssdRegistrationIdentityPort {
  return {
    async sendRegistrationOtp(msisdn: string): Promise<void> {
      try {
        await identity.sendOtp(msisdn);
      } catch (error) {
        if (error instanceof RateLimitError) {
          throw new UssdRegistrationError("rate_limited", "OTP limit reached. Wait and try again.");
        }
        throw new UssdRegistrationError("unavailable", "Service temporarily unavailable.");
      }
    },

    async verifyOtpAndRegister(msisdn, otp, payload) {
      try {
        await identity.verifyOtp(msisdn, otp);
      } catch (error) {
        if (error instanceof ValidationError) {
          throw new UssdRegistrationError("invalid_otp", "Invalid or expired OTP.");
        }
        if (error instanceof RateLimitError) {
          throw new UssdRegistrationError("rate_limited", "Too many attempts. Try again later.");
        }
        throw new UssdRegistrationError("unavailable", "Service temporarily unavailable.");
      }

      try {
        const user = await identity.register(toRegisterInput(msisdn, payload), msisdn);
        return { userId: user.id };
      } catch (error) {
        if (error instanceof ConflictError) {
          throw new UssdRegistrationError("duplicate_msisdn", DUPLICATE_MSISDN_MESSAGE);
        }
        throw new UssdRegistrationError("unavailable", "Service temporarily unavailable.");
      }
    },
  };
}
