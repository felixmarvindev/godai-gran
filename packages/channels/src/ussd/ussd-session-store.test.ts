import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Redis } from "ioredis";
import {
  MemoryUssdSessionStore,
  RedisUssdSessionStore,
  USSD_MENU_VERSION,
  USSD_SESSION_TTL_SECONDS,
  type UssdSessionState,
} from "./ussd-session-store.js";

function sampleState(overrides: Partial<UssdSessionState> = {}): UssdSessionState {
  return {
    flow: "registration",
    screen: 2,
    menuVersion: USSD_MENU_VERSION,
    userId: null,
    context: { fullName: "Jane Doe" },
    updatedAt: "2026-07-08T10:00:00.000Z",
    ...overrides,
  };
}

describe("MemoryUssdSessionStore", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-08T10:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("stores and retrieves session state", async () => {
    const store = new MemoryUssdSessionStore();
    const state = sampleState();

    await store.set("sess-1", state);
    const loaded = await store.get("sess-1");

    expect(loaded).toMatchObject({
      flow: "registration",
      screen: 2,
      menuVersion: USSD_MENU_VERSION,
      userId: null,
      context: { fullName: "Jane Doe" },
    });
    expect(loaded?.updatedAt).toBe("2026-07-08T10:00:00.000Z");
  });

  it("returns null for unknown session", async () => {
    const store = new MemoryUssdSessionStore();
    expect(await store.get("missing")).toBeNull();
  });

  it("expires session after TTL", async () => {
    const store = new MemoryUssdSessionStore();
    await store.set("sess-ttl", sampleState(), 180);

    vi.advanceTimersByTime(179_000);
    expect(await store.get("sess-ttl")).not.toBeNull();

    vi.advanceTimersByTime(2_000);
    expect(await store.get("sess-ttl")).toBeNull();
  });

  it("refreshes updatedAt and TTL on set", async () => {
    const store = new MemoryUssdSessionStore();
    await store.set("sess-refresh", sampleState());

    vi.advanceTimersByTime(60_000);
    vi.setSystemTime(new Date("2026-07-08T10:01:00.000Z"));
    await store.set("sess-refresh", sampleState({ screen: 3 }));

    const loaded = await store.get("sess-refresh");
    expect(loaded?.screen).toBe(3);
    expect(loaded?.updatedAt).toBe("2026-07-08T10:01:00.000Z");

    vi.advanceTimersByTime(179_000);
    expect(await store.get("sess-refresh")).not.toBeNull();
  });

  it("deletes session", async () => {
    const store = new MemoryUssdSessionStore();
    await store.set("sess-del", sampleState());
    await store.delete("sess-del");
    expect(await store.get("sess-del")).toBeNull();
  });
});

class MockRedis {
  private readonly entries = new Map<string, { value: string; expiresAt?: number }>();

  async get(key: string): Promise<string | null> {
    const entry = this.entries.get(key);
    if (!entry) {
      return null;
    }
    if (entry.expiresAt !== undefined && entry.expiresAt < Date.now()) {
      this.entries.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: string, mode?: string, ttl?: number): Promise<"OK"> {
    const expiresAt =
      mode === "EX" && typeof ttl === "number" ? Date.now() + ttl * 1000 : undefined;
    this.entries.set(key, { value, expiresAt });
    return "OK";
  }

  async del(key: string): Promise<number> {
    return this.entries.delete(key) ? 1 : 0;
  }
}

describe("RedisUssdSessionStore", () => {
  it("uses ussd:session key prefix and default TTL", async () => {
    const redis = new MockRedis();
    const store = new RedisUssdSessionStore(redis as unknown as Redis);
    const setSpy = vi.spyOn(redis, "set");

    await store.set("at-123", sampleState());

    expect(setSpy).toHaveBeenCalledWith(
      "ussd:session:at-123",
      expect.any(String),
      "EX",
      USSD_SESSION_TTL_SECONDS
    );

    const loaded = await store.get("at-123");
    expect(loaded?.flow).toBe("registration");
  });

  it("deletes session key", async () => {
    const redis = new MockRedis();
    const store = new RedisUssdSessionStore(redis as unknown as Redis);

    await store.set("at-456", sampleState());
    await store.delete("at-456");

    expect(await store.get("at-456")).toBeNull();
  });
});
