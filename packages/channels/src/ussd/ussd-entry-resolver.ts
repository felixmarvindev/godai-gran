import type { UssdInbound } from "../index.js";
import type { UssdEntryResolver } from "./ussd-engine.js";
import { USSD_MENU_VERSION, type UssdSessionState } from "./ussd-session-store.js";

export const ENROLMENT_COMING_SOON_MESSAGE =
  "You are already registered. Enrolment opens soon. Thank you for using Godai.";

export interface UssdUserLookup {
  findByMsisdn(msisdn: string): Promise<{ id: string } | null>;
}

function newRegistrationSession(): UssdSessionState {
  return {
    flow: "registration",
    screen: 1,
    menuVersion: USSD_MENU_VERSION,
    userId: null,
    context: {},
    updatedAt: new Date().toISOString(),
  };
}

function registeredPlaceholderSession(userId: string): UssdSessionState {
  return {
    flow: "main_menu",
    screen: 0,
    menuVersion: USSD_MENU_VERSION,
    userId,
    context: { entryPlaceholder: true },
    updatedAt: new Date().toISOString(),
  };
}

/** Routes new USSD sessions based on whether MSISDN is already registered. */
export function createUssdEntryResolver(lookup: UssdUserLookup): UssdEntryResolver {
  return {
    async resolve(inbound: UssdInbound): Promise<UssdSessionState> {
      const user = await lookup.findByMsisdn(inbound.msisdn);
      if (user) {
        return registeredPlaceholderSession(user.id);
      }
      return newRegistrationSession();
    },
  };
}
