import type { KeywordAction, KeywordActionType } from "./keyword-parser.js";
import { parseKeyword } from "./keyword-parser.js";

export const HELP_REPLY =
  "Godai support: dial *384# for USSD menu, or ask your field agent. Reply STOP to pause lessons.";

export const STOP_REPLY = "Lessons paused. Reply START or RESUME when you are ready to continue.";

export const RESUME_REPLY = "Welcome back. Lessons will resume on the next scheduled day.";

export const DONE_STUB_REPLY =
  "Assignment received. Thank you! (Full assignment workflow ships in a later sprint.)";

export const DEFERRED_REPLY =
  "Thanks — that feature is coming soon. Reply 1 after reading a lesson, or HELP for support.";

export interface KeywordHandlerUserLookup {
  findByMsisdn(msisdn: string): Promise<{ id: string } | null>;
}

export interface LessonLogPort {
  /** Confirm read on the latest delivered lesson log; returns log id if updated. */
  confirmLatestDeliveredRead(userId: string): Promise<{ lessonLogId: string } | null>;
}

export interface EnrolmentPausePort {
  pauseActive(userId: string): Promise<boolean>;
  resumePaused(userId: string): Promise<boolean>;
}

export interface KeywordHandleResult {
  action: KeywordActionType;
  reply: string | null;
  lessonLogId?: string;
  handled: boolean;
}

/** Fired after a successful confirm-read (S4-09) — use to cancel S4-10 reminders. */
export type OnReadConfirmed = (event: {
  userId: string;
  lessonLogId: string;
}) => Promise<void> | void;

/**
 * Apply inbound keyword actions (S3-12). QUIZ/PROGRESS/CERT deferred.
 */
export class InboundKeywordHandler {
  constructor(
    private readonly users: KeywordHandlerUserLookup,
    private readonly lessonLogs: LessonLogPort,
    private readonly enrolments: EnrolmentPausePort,
    private readonly onReadConfirmed?: OnReadConfirmed
  ) {}

  async handle(input: { msisdn: string; text: string }): Promise<KeywordHandleResult> {
    const action = parseKeyword(input.text);
    return this.dispatch(input.msisdn, action);
  }

  private async dispatch(msisdn: string, action: KeywordAction): Promise<KeywordHandleResult> {
    switch (action.type) {
      case "confirm_read": {
        const user = await this.users.findByMsisdn(msisdn);
        if (!user) {
          return { action: action.type, reply: null, handled: false };
        }
        const confirmed = await this.lessonLogs.confirmLatestDeliveredRead(user.id);
        if (confirmed && this.onReadConfirmed) {
          await this.onReadConfirmed({
            userId: user.id,
            lessonLogId: confirmed.lessonLogId,
          });
        }
        return {
          action: action.type,
          reply: null,
          handled: confirmed !== null,
          ...(confirmed ? { lessonLogId: confirmed.lessonLogId } : {}),
        };
      }
      case "submit_assignment":
        return { action: action.type, reply: DONE_STUB_REPLY, handled: true };
      case "help":
        return { action: action.type, reply: HELP_REPLY, handled: true };
      case "stop": {
        const user = await this.users.findByMsisdn(msisdn);
        if (user) {
          await this.enrolments.pauseActive(user.id);
        }
        return { action: action.type, reply: STOP_REPLY, handled: true };
      }
      case "resume": {
        const user = await this.users.findByMsisdn(msisdn);
        if (user) {
          await this.enrolments.resumePaused(user.id);
        }
        return { action: action.type, reply: RESUME_REPLY, handled: true };
      }
      case "quiz":
      case "progress":
      case "cert":
        return { action: action.type, reply: DEFERRED_REPLY, handled: true };
      case "unknown":
        return { action: action.type, reply: null, handled: false };
    }
  }
}
