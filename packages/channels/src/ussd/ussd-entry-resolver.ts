import type { UssdInbound } from "../index.js";
import type { UssdEntryResolver } from "./ussd-engine.js";
import { USSD_MENU_VERSION, type UssdSessionState } from "./ussd-session-store.js";
import type { UssdEnrolmentLookup } from "./enrolment/enrolment-ports.js";
import { createInitialEnrolmentSession } from "./enrolment/enrolment-handler.js";
import { createMainMenuSession } from "./main-menu/main-menu-handler.js";
import { createPausedSession } from "./paused/paused-handler.js";

/** @deprecated Sprint 2 placeholder — kept for reference only */
export const ENROLMENT_COMING_SOON_MESSAGE =
  "You are already registered. Enrolment opens soon. Thank you for using Godai.";

export interface UssdUserLookup {
  findByMsisdn(msisdn: string): Promise<{ id: string; fullName: string } | null>;
}

export function firstNameFrom(fullName: string): string {
  const token = fullName.trim().split(/\s+/)[0];
  return token && token.length > 0 ? token : "there";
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
 * - registered + active enrolment → main_menu
 * - registered + paused enrolment → paused resume
 * - registered, no active/paused → enrolment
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

      const firstName = firstNameFrom(user.fullName);

      const active = await enrolmentLookup.getActiveEnrolment(user.id);
      if (active) {
        return createMainMenuSession(user.id, active, firstName);
      }

      const paused = await enrolmentLookup.getPausedEnrolment(user.id);
      if (paused) {
        return createPausedSession(user.id, paused, firstName);
      }

      return createInitialEnrolmentSession(user.id, firstName);
    },
  };
}
