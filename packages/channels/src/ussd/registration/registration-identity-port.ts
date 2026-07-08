import type { RegisterUserInput } from "@godai/platform-kernel";

export interface UssdRegistrationPayload {
  fullName: string;
  nationalId: string;
  countyId: number;
  subcountyId?: number;
  wardId?: number;
  userType: RegisterUserInput["userType"];
  registrationChannel: RegisterUserInput["registrationChannel"];
  whatsappOptedIn: boolean;
}

export type UssdRegistrationErrorCode =
  "invalid_otp" | "duplicate_msisdn" | "rate_limited" | "unavailable";

export class UssdRegistrationError extends Error {
  constructor(
    readonly code: UssdRegistrationErrorCode,
    message: string
  ) {
    super(message);
    this.name = "UssdRegistrationError";
  }
}

export interface UssdRegistrationIdentityPort {
  sendRegistrationOtp(msisdn: string): Promise<void>;
  verifyOtpAndRegister(
    msisdn: string,
    otp: string,
    payload: UssdRegistrationPayload
  ): Promise<{ userId: string }>;
}
