import type { UssdInbound, UssdOutbound } from "../index.js";
import { parseUssdInput } from "./ussd-input.js";
import { createUssdEntryResolver } from "./ussd-entry-resolver.js";
import type { UssdFlow, UssdSessionState, UssdSessionStore } from "./ussd-session-store.js";
import { USSD_MENU_VERSION } from "./ussd-session-store.js";

export const MAX_INVALID_RETRIES = 3;

export interface UssdHandlerContext {
  inbound: UssdInbound;
  session: UssdSessionState;
  /** User input for this request only */
  input: string;
  /** Full cumulative segments from AT */
  segments: string[];
}

export interface UssdHandlerResult {
  outbound: UssdOutbound;
  session: UssdSessionState;
  /** When false, engine increments invalid retry counter for the current screen */
  valid: boolean;
}

export interface UssdFlowHandler {
  readonly flow: UssdFlow;
  handle(ctx: UssdHandlerContext): Promise<UssdHandlerResult> | UssdHandlerResult;
}

export interface UssdEntryResolver {
  resolve(inbound: UssdInbound): Promise<UssdSessionState> | UssdSessionState;
}

export interface UssdEngineOptions {
  sessions: UssdSessionStore;
  handlers: UssdFlowHandler[];
  entryResolver: UssdEntryResolver;
  menuVersion?: string;
  /** Fired once when a dial creates a new session (S9-06 unit economics). */
  onNewSession?: (event: {
    sessionId: string;
    msisdn: string;
    serviceCode: string;
  }) => void | Promise<void>;
}

const LAST_INBOUND_TEXT_KEY = "lastInboundText";
const INVALID_RETRIES_KEY = "invalidRetries";

function endMessage(message: string): UssdOutbound {
  return { message, continueSession: false };
}

function getContextString(context: UssdSessionState["context"], key: string): string | undefined {
  const value = context[key];
  return typeof value === "string" ? value : undefined;
}

function getInvalidRetries(session: UssdSessionState): number {
  const value = session.context[INVALID_RETRIES_KEY];
  return typeof value === "number" ? value : 0;
}

function withInvalidRetries(session: UssdSessionState, retries: number): UssdSessionState {
  return {
    ...session,
    context: { ...session.context, [INVALID_RETRIES_KEY]: retries },
  };
}

function resetSessionForMenuVersion(
  session: UssdSessionState,
  menuVersion: string
): UssdSessionState {
  const context: UssdSessionState["context"] = {};
  if (session.userId !== null) {
    context.userId = session.userId;
  }

  return {
    ...session,
    menuVersion,
    screen: 1,
    context,
    updatedAt: new Date().toISOString(),
  };
}

function handlerMap(handlers: UssdFlowHandler[]): Map<UssdFlow, UssdFlowHandler> {
  return new Map(handlers.map((handler) => [handler.flow, handler]));
}

export class UssdEngine {
  private readonly sessions: UssdSessionStore;
  private readonly handlers: Map<UssdFlow, UssdFlowHandler>;
  private readonly entryResolver: UssdEntryResolver;
  private readonly menuVersion: string;
  private readonly onNewSession?: UssdEngineOptions["onNewSession"];

  constructor(options: UssdEngineOptions) {
    this.sessions = options.sessions;
    this.handlers = handlerMap(options.handlers);
    this.entryResolver = options.entryResolver;
    this.menuVersion = options.menuVersion ?? USSD_MENU_VERSION;
    this.onNewSession = options.onNewSession;
  }

  async handle(inbound: UssdInbound): Promise<UssdOutbound> {
    let session = await this.sessions.get(inbound.sessionId);

    if (session && session.menuVersion !== this.menuVersion) {
      session = resetSessionForMenuVersion(session, this.menuVersion);
    }

    const previousText = session
      ? getContextString(session.context, LAST_INBOUND_TEXT_KEY)
      : undefined;

    if (!session) {
      session = await this.entryResolver.resolve(inbound);
      await this.onNewSession?.({
        sessionId: inbound.sessionId,
        msisdn: inbound.msisdn,
        serviceCode: inbound.serviceCode,
      });
    }

    const { input, segments } = parseUssdInput(inbound.text, previousText);
    const handler = this.handlers.get(session.flow);

    if (!handler) {
      await this.sessions.delete(inbound.sessionId);
      return endMessage("Service temporarily unavailable. Try again.");
    }

    try {
      const result = await handler.handle({ inbound, session, input, segments });
      let nextSession: UssdSessionState = {
        ...result.session,
        context: {
          ...result.session.context,
          [LAST_INBOUND_TEXT_KEY]: inbound.text,
        },
      };

      if (!result.valid) {
        const retries = getInvalidRetries(nextSession) + 1;
        if (retries >= MAX_INVALID_RETRIES) {
          await this.sessions.delete(inbound.sessionId);
          return endMessage("Too many invalid attempts. Please dial again later.");
        }
        nextSession = withInvalidRetries(nextSession, retries);
      } else {
        nextSession = withInvalidRetries(nextSession, 0);
      }

      if (result.outbound.continueSession) {
        await this.sessions.set(inbound.sessionId, nextSession);
      } else {
        await this.sessions.delete(inbound.sessionId);
      }

      return result.outbound;
    } catch {
      await this.sessions.delete(inbound.sessionId);
      return endMessage("Service temporarily unavailable. Try again.");
    }
  }
}

/** Default new-session bootstrap — always registration (tests only) */
export function createRegistrationEntryResolver(): UssdEntryResolver {
  return createUssdEntryResolver(
    { findByMsisdn: async () => null },
    {
      getActiveEnrolment: async () => null,
      getPausedEnrolment: async () => null,
      resumePausedEnrolment: async () => null,
    }
  );
}
