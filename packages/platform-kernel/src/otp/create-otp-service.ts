import { Redis } from "ioredis";
import { MemoryOtpStore, RedisOtpStore, type OtpStore } from "./otp-store.js";
import { OtpService, type OtpIssuedHandler } from "./otp-service.js";

export function createOtpStore(redisUrl?: string): OtpStore {
  if (redisUrl) {
    const redis = new Redis(redisUrl, { maxRetriesPerRequest: 1, lazyConnect: true });
    return new RedisOtpStore(redis);
  }
  return new MemoryOtpStore();
}

export function createOtpService(
  redisUrl: string | undefined,
  nodeEnv: string,
  onOtpIssued?: OtpIssuedHandler
): OtpService {
  return new OtpService(createOtpStore(redisUrl), nodeEnv !== "production", onOtpIssued);
}
