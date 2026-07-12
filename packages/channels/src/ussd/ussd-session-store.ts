import type { Redis } from "ioredis";
import { Redis as RedisClient } from "ioredis";

/** Bump when USSD menu structure changes — stale sessions restart. */
export const USSD_MENU_VERSION = "2026-07-12-cert-v1";

export const USSD_SESSION_TTL_SECONDS = 180;

export type UssdFlow =
  | "registration"
  | "enrolment"
  | "main_menu"
  | "paused"
  | "lesson"
  | "quiz"
  | "progress"
  | "certificates";

/** Flow-specific temp data (not yet persisted to DB). */
export type UssdSessionContext = Record<string, unknown>;

export interface UssdSessionState {
  flow: UssdFlow;
  screen: number;
  menuVersion: string;
  userId: string | null;
  context: UssdSessionContext;
  updatedAt: string;
}

export interface UssdSessionStore {
  get(sessionId: string): Promise<UssdSessionState | null>;
  set(sessionId: string, state: UssdSessionState, ttlSeconds?: number): Promise<void>;
  delete(sessionId: string): Promise<void>;
}

const SESSION_PREFIX = "ussd:session:";

function sessionKey(sessionId: string): string {
  return `${SESSION_PREFIX}${sessionId}`;
}

function parseSessionState(raw: string): UssdSessionState | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }
    const state = parsed as UssdSessionState;
    if (
      typeof state.flow !== "string" ||
      typeof state.screen !== "number" ||
      typeof state.menuVersion !== "string" ||
      typeof state.updatedAt !== "string" ||
      typeof state.context !== "object" ||
      state.context === null
    ) {
      return null;
    }
    if (state.userId !== null && typeof state.userId !== "string") {
      return null;
    }
    return state;
  } catch {
    return null;
  }
}

/** In-memory session store for tests and local dev without Redis */
export class MemoryUssdSessionStore implements UssdSessionStore {
  private readonly sessions = new Map<string, { state: UssdSessionState; expiresAt: number }>();

  async get(sessionId: string): Promise<UssdSessionState | null> {
    const entry = this.sessions.get(sessionId);
    if (!entry) {
      return null;
    }
    if (entry.expiresAt < Date.now()) {
      this.sessions.delete(sessionId);
      return null;
    }
    return entry.state;
  }

  async set(
    sessionId: string,
    state: UssdSessionState,
    ttlSeconds = USSD_SESSION_TTL_SECONDS
  ): Promise<void> {
    this.sessions.set(sessionId, {
      state: { ...state, updatedAt: new Date().toISOString() },
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async delete(sessionId: string): Promise<void> {
    this.sessions.delete(sessionId);
  }
}

/** Redis-backed USSD session store (staging/production) */
export class RedisUssdSessionStore implements UssdSessionStore {
  constructor(private readonly redis: Redis) {}

  async get(sessionId: string): Promise<UssdSessionState | null> {
    const raw = await this.redis.get(sessionKey(sessionId));
    if (!raw) {
      return null;
    }
    return parseSessionState(raw);
  }

  async set(
    sessionId: string,
    state: UssdSessionState,
    ttlSeconds = USSD_SESSION_TTL_SECONDS
  ): Promise<void> {
    const payload: UssdSessionState = {
      ...state,
      updatedAt: new Date().toISOString(),
    };
    await this.redis.set(sessionKey(sessionId), JSON.stringify(payload), "EX", ttlSeconds);
  }

  async delete(sessionId: string): Promise<void> {
    await this.redis.del(sessionKey(sessionId));
  }
}

export function createUssdSessionStore(redisUrl?: string): UssdSessionStore {
  if (redisUrl) {
    const redis = new RedisClient(redisUrl, { maxRetriesPerRequest: 1, lazyConnect: true });
    return new RedisUssdSessionStore(redis);
  }
  return new MemoryUssdSessionStore();
}
