import { beforeEach, describe, expect, it } from "vitest";
import { LocationSearchService, type LocationRecord } from "@godai/platform-kernel";
import type { UssdInbound } from "../../index.js";
import { createRegistrationEntryResolver, UssdEngine } from "../ussd-engine.js";
import { MemoryUssdSessionStore } from "../ussd-session-store.js";
import {
  DECLINE_MESSAGE,
  DUPLICATE_MSISDN_MESSAGE,
  SCREEN1_PROMPT,
  SCREEN2_PROMPT,
  SCREEN3_PROMPT,
  SCREEN4_COUNTY_PROMPT,
  SCREEN5_SUBCOUNTY_PROMPT,
  SCREEN6_WARD_PROMPT,
  SCREEN7_USER_TYPE_PROMPT,
  SCREEN8_CHANNEL_PROMPT,
  SCREEN9_OTP_PROMPT,
  SCREEN10_SUCCESS_MESSAGE,
  USSD_MAX_PROMPT_CHARS,
} from "./prompts.js";
import {
  UssdRegistrationError,
  type UssdRegistrationIdentityPort,
} from "./registration-identity-port.js";
import {
  assertPromptWithinLimit,
  createInitialRegistrationSession,
  RegistrationUssdHandler,
} from "./registration-handler.js";

function inbound(overrides: Partial<UssdInbound> = {}): UssdInbound {
  return {
    sessionId: "sess-reg",
    msisdn: "+254712345678",
    text: "",
    serviceCode: "*384#",
    ...overrides,
  };
}

class InMemoryLocationDataSource {
  constructor(private readonly records: LocationRecord[]) {}

  async findCountyByCode(code: string): Promise<LocationRecord | null> {
    return this.records.find((r) => r.level === 1 && r.code === code) ?? null;
  }

  async listByLevelAndParent(level: number, parentId: number | null): Promise<LocationRecord[]> {
    return this.records
      .filter((r) => r.level === level && r.parentId === parentId)
      .sort((a, b) => {
        if (level === 1 && a.code && b.code) {
          return a.code.localeCompare(b.code);
        }
        return a.name.localeCompare(b.name);
      });
  }
}

const locationFixture: LocationRecord[] = [
  { id: 1, level: 1, name: "Mombasa", code: "001", parentId: null },
  { id: 21, level: 1, name: "Murang'a", code: "021", parentId: null },
  { id: 30, level: 1, name: "Kisii", code: "030", parentId: null },
  { id: 31, level: 1, name: "Kilifi", code: "031", parentId: null },
  { id: 2101, level: 2, name: "KANDARA", code: null, parentId: 21 },
  { id: 210101, level: 3, name: "Ithanga", code: null, parentId: 2101 },
];

function createLocationService(): LocationSearchService {
  return new LocationSearchService(new InMemoryLocationDataSource(locationFixture));
}

function createMockIdentity(
  overrides: Partial<UssdRegistrationIdentityPort> = {}
): UssdRegistrationIdentityPort {
  return {
    sendRegistrationOtp: async () => {},
    verifyOtpAndRegister: async () => ({ userId: "user-test-1" }),
    ...overrides,
  };
}

async function dialThroughCounty(engine: UssdEngine): Promise<void> {
  await engine.handle(inbound());
  await engine.handle(inbound({ text: "1" }));
  await engine.handle(inbound({ text: "1*Jane Doe" }));
  await engine.handle(inbound({ text: "1*Jane Doe*12345678" }));
  await engine.handle(inbound({ text: "1*Jane Doe*12345678*21" }));
  await engine.handle(inbound({ text: "1*Jane Doe*12345678*21*1" }));
}

describe("registration prompts", () => {
  it("keeps screen prompts within USSD char limit", () => {
    for (const prompt of [
      SCREEN1_PROMPT,
      SCREEN2_PROMPT,
      SCREEN3_PROMPT,
      SCREEN4_COUNTY_PROMPT,
      SCREEN5_SUBCOUNTY_PROMPT,
      SCREEN6_WARD_PROMPT,
      SCREEN7_USER_TYPE_PROMPT,
      SCREEN8_CHANNEL_PROMPT,
      SCREEN9_OTP_PROMPT,
      SCREEN10_SUCCESS_MESSAGE,
      DECLINE_MESSAGE,
    ]) {
      assertPromptWithinLimit(prompt);
      expect(prompt.length).toBeLessThanOrEqual(USSD_MAX_PROMPT_CHARS);
    }
  });
});

describe("RegistrationUssdHandler with UssdEngine", () => {
  let sessions: MemoryUssdSessionStore;
  let engine: UssdEngine;

  beforeEach(() => {
    sessions = new MemoryUssdSessionStore();
    engine = new UssdEngine({
      sessions,
      entryResolver: createRegistrationEntryResolver(),
      handlers: [new RegistrationUssdHandler(createLocationService(), createMockIdentity())],
    });
  });

  it("shows welcome on first dial", async () => {
    const response = await engine.handle(inbound());
    expect(response.message).toBe(SCREEN1_PROMPT);
    expect(response.continueSession).toBe(true);

    const stored = await sessions.get("sess-reg");
    expect(stored?.flow).toBe("registration");
    expect(stored?.screen).toBe(1);
  });

  it("declines registration when user picks 2", async () => {
    await engine.handle(inbound());
    const response = await engine.handle(inbound({ text: "2" }));

    expect(response.message).toBe(DECLINE_MESSAGE);
    expect(response.continueSession).toBe(false);
    expect(await sessions.get("sess-reg")).toBeNull();
  });

  it("advances consent → name → national ID", async () => {
    await engine.handle(inbound());
    await engine.handle(inbound({ text: "1" }));

    const nameResponse = await engine.handle(inbound({ text: "1*Jane Doe" }));
    expect(nameResponse.message).toBe(SCREEN3_PROMPT);
    expect(nameResponse.continueSession).toBe(true);

    const idResponse = await engine.handle(inbound({ text: "1*Jane Doe*12345678" }));
    expect(idResponse.message).toBe(SCREEN4_COUNTY_PROMPT);
    expect(idResponse.continueSession).toBe(true);

    const stored = await sessions.get("sess-reg");
    expect(stored?.screen).toBe(4);
    expect(stored?.context.fullName).toBe("Jane Doe");
    expect(stored?.context.nationalId).toBe("12345678");
  });

  it("TC-14: rejects invalid national ID", async () => {
    await engine.handle(inbound());
    await engine.handle(inbound({ text: "1" }));
    await engine.handle(inbound({ text: "1*Jane Doe" }));

    const response = await engine.handle(inbound({ text: "1*Jane Doe*abc" }));
    expect(response.message).toContain("Invalid choice");
    expect(response.message).toContain(SCREEN3_PROMPT);
    expect(response.continueSession).toBe(true);
  });

  it("TC-25: county number 21 → confirm → screen 5", async () => {
    await engine.handle(inbound());
    await engine.handle(inbound({ text: "1" }));
    await engine.handle(inbound({ text: "1*Jane Doe" }));
    await engine.handle(inbound({ text: "1*Jane Doe*12345678" }));

    const countyResponse = await engine.handle(inbound({ text: "1*Jane Doe*12345678*21" }));
    expect(countyResponse.message).toContain("Murang'a County?");
    expect(countyResponse.continueSession).toBe(true);

    const confirmResponse = await engine.handle(inbound({ text: "1*Jane Doe*12345678*21*1" }));
    expect(confirmResponse.message).toBe(SCREEN5_SUBCOUNTY_PROMPT);
    expect(confirmResponse.continueSession).toBe(true);

    const stored = await sessions.get("sess-reg");
    expect(stored?.screen).toBe(5);
    expect(stored?.context.countyId).toBe(21);
  });

  it("TC-26: invalid county 48 → no match options", async () => {
    await engine.handle(inbound());
    await engine.handle(inbound({ text: "1" }));
    await engine.handle(inbound({ text: "1*Jane Doe" }));
    await engine.handle(inbound({ text: "1*Jane Doe*12345678" }));

    const response = await engine.handle(inbound({ text: "1*Jane Doe*12345678*48" }));
    expect(response.message).toContain("No match");
    expect(response.continueSession).toBe(true);
  });

  it("TC-22: ambiguous name ki → pick list", async () => {
    await engine.handle(inbound());
    await engine.handle(inbound({ text: "1" }));
    await engine.handle(inbound({ text: "1*Jane Doe" }));
    await engine.handle(inbound({ text: "1*Jane Doe*12345678" }));

    const response = await engine.handle(inbound({ text: "1*Jane Doe*12345678*ki" }));
    expect(response.message).toContain("Kisii");
    expect(response.message).toContain("Kilifi");
    expect(response.continueSession).toBe(true);
  });

  it("screens 5–8: sub-county → ward → user type → channel preference", async () => {
    await dialThroughCounty(engine);

    const subcountyResponse = await engine.handle(
      inbound({ text: "1*Jane Doe*12345678*21*1*kandara" })
    );
    expect(subcountyResponse.message).toContain("KANDARA Sub-county?");
    expect(subcountyResponse.continueSession).toBe(true);

    const wardPrompt = await engine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1" }));
    expect(wardPrompt.message).toBe(SCREEN6_WARD_PROMPT);
    expect(wardPrompt.continueSession).toBe(true);

    const wardConfirm = await engine.handle(
      inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga" })
    );
    expect(wardConfirm.message).toContain("Ithanga Ward?");

    const userTypePrompt = await engine.handle(
      inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1" })
    );
    expect(userTypePrompt.message).toBe(SCREEN7_USER_TYPE_PROMPT);

    const channelPrompt = await engine.handle(
      inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*1" })
    );
    expect(channelPrompt.message).toBe(SCREEN8_CHANNEL_PROMPT);

    const otpPrompt = await engine.handle(
      inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*1*1" })
    );
    expect(otpPrompt.message).toBe(SCREEN9_OTP_PROMPT);
    expect(otpPrompt.continueSession).toBe(true);

    const stored = await sessions.get("sess-reg");
    expect(stored?.screen).toBe(9);
    expect(stored?.context.countyId).toBe(21);
    expect(stored?.context.subcountyId).toBe(2101);
    expect(stored?.context.wardId).toBe(210101);
    expect(stored?.context.userType).toBe("smallholder");
    expect(stored?.context.registrationChannel).toBe("ussd");
    expect(stored?.context.preferredChannel).toBe("whatsapp");
    expect(stored?.context.whatsappOptedIn).toBe(true);
  });

  it("screen 8 option 2 stores SMS preference", async () => {
    await dialThroughCounty(engine);
    await engine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara" }));
    await engine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1" }));
    await engine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga" }));
    await engine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1" }));
    await engine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*2" }));
    await engine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*2*2" }));

    const stored = await sessions.get("sess-reg");
    expect(stored?.context.preferredChannel).toBe("sms");
    expect(stored?.context.whatsappOptedIn).toBe(false);
  });

  it("screen 9 sends OTP on first entry", async () => {
    let otpSent = false;
    const identity = createMockIdentity({
      sendRegistrationOtp: async () => {
        otpSent = true;
      },
    });
    const otpEngine = new UssdEngine({
      sessions,
      entryResolver: createRegistrationEntryResolver(),
      handlers: [new RegistrationUssdHandler(createLocationService(), identity)],
    });

    await dialThroughCounty(otpEngine);
    await otpEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara" }));
    await otpEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1" }));
    await otpEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga" }));
    await otpEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1" }));
    await otpEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*1" }));
    await otpEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*1*1" }));

    const otpPrompt = await otpEngine.handle(
      inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*1*1" })
    );
    expect(otpSent).toBe(true);
    expect(otpPrompt.message).toContain("OTP");
    expect(otpPrompt.continueSession).toBe(true);
  });

  it("TC-01: valid OTP completes registration with success END", async () => {
    let registered = false;
    const identity = createMockIdentity({
      verifyOtpAndRegister: async (_msisdn, otp, payload) => {
        expect(otp).toBe("1234");
        expect(payload.fullName).toBe("Jane Doe");
        expect(payload.countyId).toBe(21);
        registered = true;
        return { userId: "user-abc" };
      },
    });
    const regEngine = new UssdEngine({
      sessions,
      entryResolver: createRegistrationEntryResolver(),
      handlers: [new RegistrationUssdHandler(createLocationService(), identity)],
    });

    await dialThroughCounty(regEngine);
    await regEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara" }));
    await regEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1" }));
    await regEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga" }));
    await regEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1" }));
    await regEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*1" }));
    await regEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*1*1" }));
    await regEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*1*1" }));

    const success = await regEngine.handle(
      inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*1*1*1234" })
    );
    expect(registered).toBe(true);
    expect(success.message).toBe(SCREEN10_SUCCESS_MESSAGE);
    expect(success.continueSession).toBe(false);
    expect(await sessions.get("sess-reg")).toBeNull();
  });

  it("TC-13: duplicate MSISDN returns error END", async () => {
    const identity = createMockIdentity({
      verifyOtpAndRegister: async () => {
        throw new UssdRegistrationError("duplicate_msisdn", DUPLICATE_MSISDN_MESSAGE);
      },
    });
    const dupEngine = new UssdEngine({
      sessions,
      entryResolver: createRegistrationEntryResolver(),
      handlers: [new RegistrationUssdHandler(createLocationService(), identity)],
    });

    await dialThroughCounty(dupEngine);
    await dupEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara" }));
    await dupEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1" }));
    await dupEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga" }));
    await dupEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1" }));
    await dupEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*1" }));
    await dupEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*1*1" }));
    await dupEngine.handle(inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*1*1" }));

    const response = await dupEngine.handle(
      inbound({ text: "1*Jane Doe*12345678*21*1*kandara*1*ithanga*1*1*1*1234" })
    );
    expect(response.message).toBe(DUPLICATE_MSISDN_MESSAGE);
    expect(response.continueSession).toBe(false);
  });
});

describe("createInitialRegistrationSession", () => {
  it("starts at screen 1 with empty context", () => {
    const session = createInitialRegistrationSession();
    expect(session.flow).toBe("registration");
    expect(session.screen).toBe(1);
    expect(session.context).toEqual({});
  });
});
