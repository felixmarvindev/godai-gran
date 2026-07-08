import type { UssdHandlerContext, UssdHandlerResult } from "../ussd-engine.js";
import type { UssdSessionState } from "../ussd-session-store.js";
import {
  UssdRegistrationError,
  type UssdRegistrationIdentityPort,
  type UssdRegistrationPayload,
} from "./registration-identity-port.js";
import {
  DUPLICATE_MSISDN_MESSAGE,
  SCREEN9_OTP_PROMPT,
  SCREEN10_SUCCESS_MESSAGE,
  withInvalidPrefix,
} from "./prompts.js";

const OTP_PATTERN = /^\d{4}$/;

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

function buildPayload(session: UssdSessionState): UssdRegistrationPayload | null {
  const fullName = typeof session.context.fullName === "string" ? session.context.fullName : null;
  const nationalId =
    typeof session.context.nationalId === "string" ? session.context.nationalId : null;
  const countyId = typeof session.context.countyId === "number" ? session.context.countyId : null;
  const userType = typeof session.context.userType === "string" ? session.context.userType : null;
  const registrationChannel =
    typeof session.context.registrationChannel === "string"
      ? session.context.registrationChannel
      : "ussd";

  if (!fullName || !nationalId || countyId === null || !userType) {
    return null;
  }

  const subcountyId =
    typeof session.context.subcountyId === "number" ? session.context.subcountyId : undefined;
  const wardId = typeof session.context.wardId === "number" ? session.context.wardId : undefined;
  const whatsappOptedIn = session.context.whatsappOptedIn === true;

  return {
    fullName,
    nationalId,
    countyId,
    subcountyId,
    wardId,
    userType: userType as UssdRegistrationPayload["userType"],
    registrationChannel: registrationChannel as UssdRegistrationPayload["registrationChannel"],
    whatsappOptedIn,
  };
}

export async function handleOtpStep(
  ctx: UssdHandlerContext,
  identity: UssdRegistrationIdentityPort
): Promise<UssdHandlerResult> {
  const otpSent = ctx.session.context.otpSent === true;

  if (ctx.input === "") {
    if (!otpSent) {
      try {
        await identity.sendRegistrationOtp(ctx.inbound.msisdn);
      } catch (error) {
        if (error instanceof UssdRegistrationError && error.code === "rate_limited") {
          return end(error.message, ctx.session);
        }
        return end("Service temporarily unavailable. Try again.", ctx.session);
      }

      return con(SCREEN9_OTP_PROMPT, {
        ...ctx.session,
        context: { ...ctx.session.context, otpSent: true },
      });
    }
    return con(SCREEN9_OTP_PROMPT, ctx.session);
  }

  if (!OTP_PATTERN.test(ctx.input.trim())) {
    return invalid(SCREEN9_OTP_PROMPT, ctx.session);
  }

  const payload = buildPayload(ctx.session);
  if (!payload) {
    return end("Registration incomplete. Dial *384# to start again.", ctx.session);
  }

  try {
    const result = await identity.verifyOtpAndRegister(
      ctx.inbound.msisdn,
      ctx.input.trim(),
      payload
    );

    return end(SCREEN10_SUCCESS_MESSAGE, {
      ...ctx.session,
      screen: 10,
      userId: result.userId,
      context: {
        ...ctx.session.context,
        registeredUserId: result.userId,
      },
    });
  } catch (error) {
    if (error instanceof UssdRegistrationError) {
      if (error.code === "invalid_otp") {
        return invalid(SCREEN9_OTP_PROMPT, ctx.session);
      }
      if (error.code === "duplicate_msisdn") {
        return end(DUPLICATE_MSISDN_MESSAGE, ctx.session);
      }
      if (error.code === "rate_limited") {
        return end(error.message, ctx.session);
      }
    }
    return end("Service temporarily unavailable. Try again.", ctx.session);
  }
}
