import { describe, expect, it, vi } from "vitest";
import type { UssdInbound } from "../index.js";
import { RegisteredPlaceholderHandler } from "./registered-placeholder-handler.js";
import { createUssdEntryResolver, ENROLMENT_COMING_SOON_MESSAGE } from "./ussd-entry-resolver.js";
import { UssdEngine } from "./ussd-engine.js";
import { MemoryUssdSessionStore } from "./ussd-session-store.js";

function inbound(overrides: Partial<UssdInbound> = {}): UssdInbound {
  return {
    sessionId: "sess-entry",
    msisdn: "+254712345678",
    text: "",
    serviceCode: "*384#",
    ...overrides,
  };
}

describe("createUssdEntryResolver", () => {
  it("routes unknown MSISDN to registration screen 1", async () => {
    const resolver = createUssdEntryResolver({
      findByMsisdn: vi.fn().mockResolvedValue(null),
    });

    const session = await resolver.resolve(inbound());

    expect(session.flow).toBe("registration");
    expect(session.screen).toBe(1);
    expect(session.userId).toBeNull();
  });

  it("routes registered MSISDN to main_menu placeholder", async () => {
    const resolver = createUssdEntryResolver({
      findByMsisdn: vi.fn().mockResolvedValue({ id: "user-42" }),
    });

    const session = await resolver.resolve(inbound());

    expect(session.flow).toBe("main_menu");
    expect(session.screen).toBe(0);
    expect(session.userId).toBe("user-42");
    expect(session.context.entryPlaceholder).toBe(true);
  });
});

describe("RegisteredPlaceholderHandler with UssdEngine", () => {
  it("ends session with enrolment coming soon message", async () => {
    const sessions = new MemoryUssdSessionStore();
    const lookup = { findByMsisdn: vi.fn().mockResolvedValue({ id: "user-42" }) };
    const engine = new UssdEngine({
      sessions,
      entryResolver: createUssdEntryResolver(lookup),
      handlers: [new RegisteredPlaceholderHandler()],
    });

    const response = await engine.handle(inbound());

    expect(lookup.findByMsisdn).toHaveBeenCalledWith("+254712345678");
    expect(response).toEqual({
      message: ENROLMENT_COMING_SOON_MESSAGE,
      continueSession: false,
    });
    expect(await sessions.get("sess-entry")).toBeNull();
  });

  it("routes new user to registration handler path", async () => {
    const sessions = new MemoryUssdSessionStore();
    const engine = new UssdEngine({
      sessions,
      entryResolver: createUssdEntryResolver({
        findByMsisdn: vi.fn().mockResolvedValue(null),
      }),
      handlers: [
        {
          flow: "registration",
          handle: (ctx) => ({
            valid: true,
            outbound: { message: "Register here", continueSession: true },
            session: ctx.session,
          }),
        },
      ],
    });

    const response = await engine.handle(inbound());

    expect(response.message).toBe("Register here");
    expect(response.continueSession).toBe(true);
    const stored = await sessions.get("sess-entry");
    expect(stored?.flow).toBe("registration");
  });
});
