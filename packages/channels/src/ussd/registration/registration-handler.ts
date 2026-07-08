import type { LocationSearchService } from "@godai/platform-kernel";
import type { UssdFlowHandler, UssdHandlerContext, UssdHandlerResult } from "../ussd-engine.js";
import { USSD_MENU_VERSION, type UssdSessionState } from "../ussd-session-store.js";
import { handleCountyStep } from "./registration-county-step.js";
import {
  DECLINE_MESSAGE,
  SCREEN1_PROMPT,
  SCREEN2_PROMPT,
  SCREEN3_PROMPT,
  SCREEN4_COUNTY_PROMPT,
  SCREEN5_SUBCOUNTY_PROMPT,
  USSD_MAX_PROMPT_CHARS,
  withInvalidPrefix,
} from "./prompts.js";

const NATIONAL_ID_PATTERN = /^\d{7,8}$/;
const FULL_NAME_PATTERN = /^[A-Za-z][A-Za-z\s'.-]{1,59}$/;

function con(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: true }, session };
}

function end(message: string, session: UssdSessionState): UssdHandlerResult {
  return { valid: true, outbound: { message, continueSession: false }, session };
}

function invalid(prompt: string, session: UssdSessionState): UssdHandlerResult {
  return {
    valid: false,
    outbound: { message: withInvalidPrefix(prompt), continueSession: true },
    session,
  };
}

function handleScreen1(ctx: UssdHandlerContext): UssdHandlerResult {
  if (ctx.input === "") {
    return con(SCREEN1_PROMPT, ctx.session);
  }
  if (ctx.input === "1") {
    return con(SCREEN2_PROMPT, { ...ctx.session, screen: 2 });
  }
  if (ctx.input === "2") {
    return end(DECLINE_MESSAGE, ctx.session);
  }
  return invalid(SCREEN1_PROMPT, ctx.session);
}

function handleScreen2(ctx: UssdHandlerContext): UssdHandlerResult {
  if (ctx.input === "") {
    return con(SCREEN2_PROMPT, ctx.session);
  }
  if (!FULL_NAME_PATTERN.test(ctx.input.trim())) {
    return invalid(SCREEN2_PROMPT, ctx.session);
  }
  return con(SCREEN3_PROMPT, {
    ...ctx.session,
    screen: 3,
    context: { ...ctx.session.context, fullName: ctx.input.trim() },
  });
}

function handleScreen3(ctx: UssdHandlerContext): UssdHandlerResult {
  if (ctx.input === "") {
    return con(SCREEN3_PROMPT, ctx.session);
  }
  if (!NATIONAL_ID_PATTERN.test(ctx.input.trim())) {
    return invalid(SCREEN3_PROMPT, ctx.session);
  }
  return con(SCREEN4_COUNTY_PROMPT, {
    ...ctx.session,
    screen: 4,
    context: {
      ...ctx.session.context,
      nationalId: ctx.input.trim(),
      countyPhase: "entry",
      locationPage: 0,
    },
  });
}

export class RegistrationUssdHandler implements UssdFlowHandler {
  readonly flow = "registration" as const;

  constructor(private readonly locations: LocationSearchService) {}

  async handle(ctx: UssdHandlerContext): Promise<UssdHandlerResult> {
    switch (ctx.session.screen) {
      case 1:
        return handleScreen1(ctx);
      case 2:
        return handleScreen2(ctx);
      case 3:
        return handleScreen3(ctx);
      case 4:
        return handleCountyStep(ctx, this.locations);
      default:
        return con(SCREEN5_SUBCOUNTY_PROMPT, ctx.session);
    }
  }
}

export function createInitialRegistrationSession(): UssdSessionState {
  return {
    flow: "registration",
    screen: 1,
    menuVersion: USSD_MENU_VERSION,
    userId: null,
    context: {},
    updatedAt: new Date().toISOString(),
  };
}

export function assertPromptWithinLimit(message: string): void {
  if (message.length > USSD_MAX_PROMPT_CHARS) {
    throw new Error(`USSD prompt exceeds ${USSD_MAX_PROMPT_CHARS} chars`);
  }
}
