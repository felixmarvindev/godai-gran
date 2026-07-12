import { randomInt } from "node:crypto";
import { RateLimitError } from "../errors.js";
import type { OtpStore } from "./otp-store.js";

const OTP_TTL_SECONDS = 600;
const MAX_OTP_SENDS_PER_HOUR = 3;

export interface OtpSendResult {
  expiresInSeconds: number;
  /** Present only in development for local testing */
  devOtp?: string;
}

export type OtpIssuedHandler = (msisdn: string, code: string) => void | Promise<void>;

export class OtpService {
  constructor(
    private readonly store: OtpStore,
    private readonly isDevelopment: boolean,
    private readonly onOtpIssued?: OtpIssuedHandler
  ) {}

  async sendOtp(msisdn: string): Promise<OtpSendResult> {
    const attempts = await this.store.recordSendAttempt(msisdn);
    if (attempts > MAX_OTP_SENDS_PER_HOUR) {
      throw new RateLimitError("OTP send limit reached (3 per hour)");
    }

    const code = randomInt(1000, 10000).toString();
    await this.store.saveOtp(msisdn, code, OTP_TTL_SECONDS);

    if (this.isDevelopment) {
      console.info(
        JSON.stringify({ level: "info", message: "OTP issued (dev only)", msisdn, otp: code })
      );
    }

    if (this.onOtpIssued) {
      await this.onOtpIssued(msisdn, code);
    }

    return {
      expiresInSeconds: OTP_TTL_SECONDS,
      devOtp: this.isDevelopment ? code : undefined,
    };
  }

  async verifyOtp(msisdn: string, code: string): Promise<boolean> {
    return this.store.verifyAndConsume(msisdn, code);
  }
}
