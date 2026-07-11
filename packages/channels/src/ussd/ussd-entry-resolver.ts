import type { UssdInbound } from "../index.js";
import type { UssdEntryResolver } from "./ussd-engine.js";
import { USSD_MENU_VERSION, type UssdSessionState } from "./ussd-session-store.js";
import type { UssdEnrolmentLookup } from "./enrolment/enrolment-ports.js";
import { createInitialEnrolmentSession } from "./enrolment/enrolment-handler.js";
import { createMainMenuSession } from "./main-menu/main-menu-handler.js";

/** @deprecated Sprint 2 placeholder — kept for reference only */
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

/**
 * Routes new USSD sessions:
 * - unknown MSISDN → registration
 * - registered, no active enrolment → enrolment
 * - registered + active enrolment → main_menu
 */
export function createUssdEntryResolver(
  lookup: UssdUserLookup,
  enrolmentLookup: UssdEnrolmentLookup
): UssdEntryResolver {
  return {
    async resolve(inbound: UssdInbound): Promise<UssdSessionState> {
      const user = await lookup.findByMsisdn(inbound.msisdn);
      if (!user) {
        return newRegistrationSession();
      }

      const active = await enrolmentLookup.getActiveEnrolment(user.id);
      if (!active) {
        return createInitialEnrolmentSession(user.id);
      }

      return createMainMenuSession(user.id, active);
    },
  };
}
