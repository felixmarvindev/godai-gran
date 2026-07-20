import type { KeywordAction, KeywordActionType } from "./keyword-parser.js";
import { parseKeyword } from "./keyword-parser.js";

export const HELP_REPLY =
  "Godai support: dial *384# for USSD menu, or ask your field agent. Reply STOP to pause lessons.";

export const STOP_REPLY = "Lessons paused. Reply START or RESUME when you are ready to continue.";

export const RESUME_REPLY = "Welcome back. Lessons will resume on the next scheduled day.";

export const DONE_REPLY = "Assignment received. Thank you! Dial *384# for progress.";

export const DONE_STUB_REPLY = DONE_REPLY;

export const DEFERRED_REPLY =
  "Thanks — that feature is coming soon. Reply 1 after reading a lesson, or HELP for support.";

export type QuizKeywordStatus =
  | { status: "ready"; weekNumber: number; attemptsRemaining: number }
  | { status: "locked"; weekNumber: number; deliveredCount: number; needed: number }
  | { status: "already_passed"; weekNumber: number }
  | { status: "blocked"; weekNumber: number }
  | { status: "recap_pending"; weekNumber: number; lessonLabels: string }
  | { status: "retest_ready"; weekNumber: number }
  | { status: "unavailable" };

export interface QuizKeywordPort {
  getStatus(userId: string): Promise<QuizKeywordStatus>;
}

export type ProgressKeywordStatus = { status: "ok"; summary: string } | { status: "unavailable" };

export interface ProgressKeywordPort {
  getSummary(userId: string): Promise<ProgressKeywordStatus>;
}

export type CertKeywordStatus =
  | { status: "issued"; certificateCode: string; courseTitle: string }
  | { status: "eligible" }
  | { status: "not_yet" }
  | { status: "unavailable" };

export interface CertKeywordPort {
  getStatus(userId: string): Promise<CertKeywordStatus>;
}

export type AssignmentDoneResult =
  | { status: "submitted"; weekNumber: number; alreadySubmitted: boolean }
  | { status: "no_enrolment" };

export interface AssignmentDonePort {
  markDone(userId: string): Promise<AssignmentDoneResult>;
}

/** Optional GRAN Tutor beta for free-form unknown messages (S10-06). */
export interface TutorKeywordPort {
  tryAnswer(msisdn: string, question: string): Promise<{ reply: string } | null>;
}

export function formatAssignmentKeywordReply(result: AssignmentDoneResult): string {
  if (result.status === "no_enrolment") {
    return "No active course. Dial *384# to enrol, then reply DONE after your Friday task.";
  }
  if (result.alreadySubmitted) {
    return `Week ${result.weekNumber} assignment already recorded. Thank you! Dial *384# anytime.`;
  }
  return `Week ${result.weekNumber} assignment received. Thank you! Dial *384# for progress.`;
}

/** WA/SMS reply for QUIZ keyword — USSD-first (S5-08). */
export function formatQuizKeywordReply(status: QuizKeywordStatus): string {
  switch (status.status) {
    case "ready":
      return `Week ${status.weekNumber} quiz unlocked (${status.attemptsRemaining} attempts left). Dial *384# → 2 Take Quiz.`;
    case "locked":
      return `Week ${status.weekNumber} quiz locked. Lessons ${status.deliveredCount}/${status.needed}. Finish weekday lessons, then dial *384#.`;
    case "already_passed":
      return `Week ${status.weekNumber} quiz already passed. Dial *384# for more.`;
    case "blocked":
      return `Week ${status.weekNumber} quiz blocked after 2 fails. Ask your field agent or dial *384#.`;
    case "recap_pending":
      return `Week ${status.weekNumber} quiz blocked. Re-read: ${status.lessonLabels}. Reply 1 after each, then dial *384# → Take Quiz.`;
    case "retest_ready":
      return `Week ${status.weekNumber} retest unlocked (1 attempt). Dial *384# → 2 Take Quiz.`;
    case "unavailable":
      return `Quiz unavailable. Dial *384# or reply HELP.`;
  }
}

/** WA/SMS reply for CERT keyword (S6-09). */
export function formatCertKeywordReply(status: CertKeywordStatus): string {
  switch (status.status) {
    case "issued":
      return `Certified: ${status.courseTitle}. Code: ${status.certificateCode}. Dial *384# → 5 My Certificates.`;
    case "eligible":
      return `You're eligible for a certificate. Dial *384# → 5 My Certificates to claim.`;
    case "not_yet":
      return `Not eligible yet. Keep lessons, quizzes & assignments. Dial *384#.`;
    case "unavailable":
      return `Certificate status unavailable. Dial *384# or reply HELP.`;
  }
}

export interface KeywordHandlerUserLookup {
  findByMsisdn(msisdn: string): Promise<{ id: string } | null>;
}

export interface LessonLogPort {
  /** Confirm read on the latest delivered lesson log; returns log id if updated. */
  confirmLatestDeliveredRead(
    userId: string
  ): Promise<{ lessonLogId: string; lessonId: string } | null>;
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

/** Fired after a successful confirm-read (S4-09) — use to cancel S4-10 reminders / S9-05 recap. */
export type OnReadConfirmed = (event: {
  userId: string;
  lessonLogId: string;
  lessonId: string;
}) => Promise<void> | void;

/**
 * Apply inbound keyword actions (S3-12 / S5-08 / S5-12 / S6-09).
 * QUIZ → unlock + dial hint. DONE → assignments.submitted. CERT → status + dial hint.
 */
export class InboundKeywordHandler {
  constructor(
    private readonly users: KeywordHandlerUserLookup,
    private readonly lessonLogs: LessonLogPort,
    private readonly enrolments: EnrolmentPausePort,
    private readonly onReadConfirmed?: OnReadConfirmed,
    private readonly quizStatus?: QuizKeywordPort,
    private readonly progressStatus?: ProgressKeywordPort,
    private readonly assignments?: AssignmentDonePort,
    private readonly certStatus?: CertKeywordPort,
    private readonly tutor?: TutorKeywordPort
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
            lessonId: confirmed.lessonId,
          });
        }
        return {
          action: action.type,
          reply: null,
          handled: confirmed !== null,
          ...(confirmed ? { lessonLogId: confirmed.lessonLogId } : {}),
        };
      }
      case "submit_assignment": {
        const user = await this.users.findByMsisdn(msisdn);
        if (!user || !this.assignments) {
          return { action: action.type, reply: DONE_REPLY, handled: true };
        }
        const result = await this.assignments.markDone(user.id);
        return {
          action: action.type,
          reply: formatAssignmentKeywordReply(result),
          handled: true,
        };
      }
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
      case "quiz": {
        const user = await this.users.findByMsisdn(msisdn);
        if (!user || !this.quizStatus) {
          return {
            action: action.type,
            reply: formatQuizKeywordReply({ status: "unavailable" }),
            handled: true,
          };
        }
        const status = await this.quizStatus.getStatus(user.id);
        return {
          action: action.type,
          reply: formatQuizKeywordReply(status),
          handled: true,
        };
      }
      case "progress": {
        const user = await this.users.findByMsisdn(msisdn);
        if (!user || !this.progressStatus) {
          return {
            action: action.type,
            reply: "Progress unavailable. Dial *384# → 3 My Progress.",
            handled: true,
          };
        }
        const status = await this.progressStatus.getSummary(user.id);
        return {
          action: action.type,
          reply:
            status.status === "ok" ? status.summary : "No enrolment found. Dial *384# to enrol.",
          handled: true,
        };
      }
      case "cert": {
        const user = await this.users.findByMsisdn(msisdn);
        if (!user || !this.certStatus) {
          return {
            action: action.type,
            reply: formatCertKeywordReply({ status: "unavailable" }),
            handled: true,
          };
        }
        const status = await this.certStatus.getStatus(user.id);
        return {
          action: action.type,
          reply: formatCertKeywordReply(status),
          handled: true,
        };
      }
      case "unknown": {
        if (this.tutor && action.raw.trim()) {
          const answered = await this.tutor.tryAnswer(msisdn, action.raw);
          if (answered?.reply?.trim()) {
            return {
              action: "tutor",
              reply: answered.reply.trim(),
              handled: true,
            };
          }
        }
        return { action: action.type, reply: null, handled: false };
      }
    }
  }
}
