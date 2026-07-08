import type { Redis } from "ioredis";

export interface OtpStore {
  saveOtp(msisdn: string, code: string, ttlSeconds: number): Promise<void>;
  verifyAndConsume(msisdn: string, code: string): Promise<boolean>;
  recordSendAttempt(msisdn: string): Promise<number>;
}

const OTP_PREFIX = "otp:";
const RATE_PREFIX = "otp-rate:";

/** In-memory OTP store for tests and local dev without Redis */
export class MemoryOtpStore implements OtpStore {
  private readonly otps = new Map<string, { code: string; expiresAt: number }>();
  private readonly sendTimestamps = new Map<string, number[]>();

  async saveOtp(msisdn: string, code: string, ttlSeconds: number): Promise<void> {
    this.otps.set(msisdn, { code, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async verifyAndConsume(msisdn: string, code: string): Promise<boolean> {
    const entry = this.otps.get(msisdn);
    if (!entry || entry.expiresAt < Date.now() || entry.code !== code) {
      return false;
    }
    this.otps.delete(msisdn);
    return true;
  }

  async recordSendAttempt(msisdn: string): Promise<number> {
    const now = Date.now();
    const hourAgo = now - 60 * 60 * 1000;
    const recent = (this.sendTimestamps.get(msisdn) ?? []).filter((t) => t > hourAgo);
    recent.push(now);
    this.sendTimestamps.set(msisdn, recent);
    return recent.length;
  }
}

/** Redis-backed OTP store for staging/production */
export class RedisOtpStore implements OtpStore {
  constructor(private readonly redis: Redis) {}

  async saveOtp(msisdn: string, code: string, ttlSeconds: number): Promise<void> {
    await this.redis.set(`${OTP_PREFIX}${msisdn}`, code, "EX", ttlSeconds);
  }

  async verifyAndConsume(msisdn: string, code: string): Promise<boolean> {
    const key = `${OTP_PREFIX}${msisdn}`;
    const stored = await this.redis.get(key);
    if (!stored || stored !== code) {
      return false;
    }
    await this.redis.del(key);
    return true;
  }

  async recordSendAttempt(msisdn: string): Promise<number> {
    const key = `${RATE_PREFIX}${msisdn}`;
    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.expire(key, 3600);
    }
    return count;
  }
}
