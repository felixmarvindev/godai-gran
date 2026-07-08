import { beforeEach, describe, expect, it } from "vitest";
import type { UssdInbound } from "../index.js";
import {
  createRegistrationEntryResolver,
  MAX_INVALID_RETRIES,
  UssdEngine,
  type UssdFlowHandler,
  type UssdHandlerContext,
  type UssdHandlerResult,
} from "./ussd-engine.js";
import {
  MemoryUssdSessionStore,
  USSD_MENU_VERSION,
  type UssdSessionState,
} from "./ussd-session-store.js";

function inbound(overrides: Partial<UssdInbound> = {}): UssdInbound {
  return {
    sessionId: "sess-1",
    msisdn: "+254712345678",
    text: "",
    serviceCode: "*384#",
    ...overrides,
  };
}

function createTestHandler(impl: (ctx: UssdHandlerContext) => UssdHandlerResult): UssdFlowHandler {
  return {
    flow: "registration",
    handle: impl,
  };
}

describe("UssdEngine", () => {
  let sessions: MemoryUssdSessionStore;
  let engine: UssdEngine;

  beforeEach(() => {
    sessions = new MemoryUssdSessionStore();
    engine = new UssdEngine({
      sessions,
      entryResolver: createRegistrationEntryResolver(),
      handlers: [
        createTestHandler((ctx) => {
          if (ctx.session.screen === 1 && ctx.input === "") {
            return {
              valid: true,
              outbound: { message: "Welcome\n1. Continue", continueSession: true },
              session: ctx.session,
            };
          }
          if (ctx.session.screen === 1 && ctx.input === "1") {
            return {
              valid: true,
              outbound: { message: "Done", continueSession: false },
              session: { ...ctx.session, screen: 2 },
            };
          }
          return {
            valid: false,
            outbound: { message: "Invalid\nWelcome\n1. Continue", continueSession: true },
            session: ctx.session,
          };
        }),
      ],
    });
  });

  it("creates a new session on first dial", async () => {
    const response = await engine.handle(inbound());

    expect(response).toEqual({
      message: "Welcome\n1. Continue",
      continueSession: true,
    });
    expect(await sessions.get("sess-1")).not.toBeNull();
  });

  it("resumes session and parses cumulative input", async () => {
    await engine.handle(inbound());
    const response = await engine.handle(inbound({ text: "1" }));

    expect(response.message).toBe("Done");
    expect(response.continueSession).toBe(false);
    expect(await sessions.get("sess-1")).toBeNull();
  });

  it("resets stale menuVersion sessions", async () => {
    const stale: UssdSessionState = {
      flow: "registration",
      screen: 5,
      menuVersion: "2026-01-01",
      userId: "user-1",
      context: { fullName: "Jane" },
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    await sessions.set("sess-1", stale);

    const handler = createTestHandler((ctx) => ({
      valid: true,
      outbound: { message: `screen-${ctx.session.screen}`, continueSession: true },
      session: ctx.session,
    }));

    const versionedEngine = new UssdEngine({
      sessions,
      entryResolver: createRegistrationEntryResolver(),
      handlers: [handler],
      menuVersion: USSD_MENU_VERSION,
    });

    const response = await versionedEngine.handle(inbound());
    const loaded = await sessions.get("sess-1");

    expect(response.message).toBe("screen-1");
    expect(loaded?.menuVersion).toBe(USSD_MENU_VERSION);
    expect(loaded?.context.fullName).toBeUndefined();
    expect(loaded?.userId).toBe("user-1");
  });

  it(`ends session after ${MAX_INVALID_RETRIES} invalid inputs`, async () => {
    await engine.handle(inbound());

    for (let i = 0; i < MAX_INVALID_RETRIES; i++) {
      const text = i === 0 ? "9" : `9${"*9".repeat(i)}`;
      const response = await engine.handle(inbound({ text }));

      if (i < MAX_INVALID_RETRIES - 1) {
        expect(response.continueSession).toBe(true);
      } else {
        expect(response.continueSession).toBe(false);
        expect(response.message).toContain("Too many invalid attempts");
      }
    }

    expect(await sessions.get("sess-1")).toBeNull();
  });

  it("deletes session when handler returns END", async () => {
    await engine.handle(inbound());
    await engine.handle(inbound({ text: "1" }));
    expect(await sessions.get("sess-1")).toBeNull();
  });

  it("returns unavailable when flow handler missing", async () => {
    const emptyEngine = new UssdEngine({
      sessions,
      entryResolver: createRegistrationEntryResolver(),
      handlers: [],
    });

    const response = await emptyEngine.handle(inbound());
    expect(response.continueSession).toBe(false);
    expect(response.message).toContain("unavailable");
  });

  it("handles handler errors gracefully", async () => {
    const failingEngine = new UssdEngine({
      sessions,
      entryResolver: createRegistrationEntryResolver(),
      handlers: [
        {
          flow: "registration",
          handle: () => {
            throw new Error("boom");
          },
        },
      ],
    });

    await failingEngine.handle(inbound());
    const response = await failingEngine.handle(inbound({ text: "1" }));

    expect(response.continueSession).toBe(false);
    expect(await sessions.get("sess-1")).toBeNull();
  });
});
