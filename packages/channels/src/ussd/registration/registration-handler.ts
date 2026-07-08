import type { LocationSearchService } from "@godai/platform-kernel";
import type { UssdFlowHandler, UssdHandlerContext, UssdHandlerResult } from "../ussd-engine.js";
import { USSD_MENU_VERSION, type UssdSessionState } from "../ussd-session-store.js";
import { handleCountyStep } from "./registration-county-step.js";
import { handleOtpStep } from "./registration-otp-step.js";
import {
  UssdRegistrationError,
  type UssdRegistrationIdentityPort,
} from "./registration-identity-port.js";
import {
  handleScopedLocationStep,
  SUBCOUNTY_STEP_CONFIG,
  WARD_STEP_CONFIG,
  type ScopedLocationStepConfig,
} from "./registration-scoped-location-step.js";
import {
  DECLINE_MESSAGE,
  REGISTRATION_CHANNEL_USSD,
  SCREEN1_PROMPT,
  SCREEN2_PROMPT,
  SCREEN3_PROMPT,
  SCREEN4_COUNTY_PROMPT,
  SCREEN7_USER_TYPE_PROMPT,
  SCREEN8_CHANNEL_PROMPT,
  SCREEN9_OTP_PROMPT,
  SCREEN10_SUCCESS_MESSAGE,
  USER_TYPE_BY_OPTION,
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

function handleScreen7(ctx: UssdHandlerContext): UssdHandlerResult {
  if (ctx.input === "") {
    return con(SCREEN7_USER_TYPE_PROMPT, ctx.session);
  }

  const userType = USER_TYPE_BY_OPTION[ctx.input];
  if (!userType) {
    return invalid(SCREEN7_USER_TYPE_PROMPT, ctx.session);
  }

  return con(SCREEN8_CHANNEL_PROMPT, {
    ...ctx.session,
    screen: 8,
    context: {
      ...ctx.session.context,
      userType,
      registrationChannel: REGISTRATION_CHANNEL_USSD,
    },
  });
}

async function handleScreen8(
  ctx: UssdHandlerContext,
  identity: UssdRegistrationIdentityPort
): Promise<UssdHandlerResult> {
  if (ctx.input === "") {
    return con(SCREEN8_CHANNEL_PROMPT, ctx.session);
  }

  const channelChoice =
    ctx.input === "1"
      ? { preferredChannel: "whatsapp" as const, whatsappOptedIn: true }
      : ctx.input === "2"
        ? { preferredChannel: "sms" as const, whatsappOptedIn: false }
        : null;

  if (!channelChoice) {
    return invalid(SCREEN8_CHANNEL_PROMPT, ctx.session);
  }

  try {
    await identity.sendRegistrationOtp(ctx.inbound.msisdn);
  } catch (error) {
    if (error instanceof UssdRegistrationError && error.code === "rate_limited") {
      return end(error.message, ctx.session);
    }
    return end("Service temporarily unavailable. Try again.", ctx.session);
  }

  return {
    valid: true,
    outbound: { message: SCREEN9_OTP_PROMPT, continueSession: true },
    session: {
      ...ctx.session,
      screen: 9,
      context: {
        ...ctx.session.context,
        ...channelChoice,
        registrationChannel: REGISTRATION_CHANNEL_USSD,
        otpSent: true,
      },
    },
  };
}

function buildScopedConfig(
  base: Omit<ScopedLocationStepConfig, "search" | "browse">
): ScopedLocationStepConfig {
  if (base.resultIdKey === "subcountyId") {
    return {
      ...base,
      search: (svc, parentId, input) => svc.searchSubcounty(parentId, input),
      browse: (svc, parentId, page) => svc.browseSubcounties(parentId, page),
    };
  }
  return {
    ...base,
    search: (svc, parentId, input) => svc.searchWard(parentId, input),
    browse: (svc, parentId, page) => svc.browseWards(parentId, page),
  };
}

export class RegistrationUssdHandler implements UssdFlowHandler {
  readonly flow = "registration" as const;

  constructor(
    private readonly locations: LocationSearchService,
    private readonly identity: UssdRegistrationIdentityPort
  ) {}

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
      case 5:
        return handleScopedLocationStep(
          ctx,
          this.locations,
          buildScopedConfig(SUBCOUNTY_STEP_CONFIG)
        );
      case 6:
        return handleScopedLocationStep(ctx, this.locations, buildScopedConfig(WARD_STEP_CONFIG));
      case 7:
        return handleScreen7(ctx);
      case 8:
        return handleScreen8(ctx, this.identity);
      case 9:
        return handleOtpStep(ctx, this.identity);
      default:
        return end(SCREEN10_SUCCESS_MESSAGE, ctx.session);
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
