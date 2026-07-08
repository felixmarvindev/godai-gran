import type { UssdFlowHandler, UssdHandlerContext, UssdHandlerResult } from "./ussd-engine.js";
import { ENROLMENT_COMING_SOON_MESSAGE } from "./ussd-entry-resolver.js";

/** Sprint 2 placeholder until enrolment flow (Sprint 3). */
export class RegisteredPlaceholderHandler implements UssdFlowHandler {
  readonly flow = "main_menu" as const;

  handle(ctx: UssdHandlerContext): UssdHandlerResult {
    return {
      valid: true,
      outbound: {
        message: ENROLMENT_COMING_SOON_MESSAGE,
        continueSession: false,
      },
      session: ctx.session,
    };
  }
}
