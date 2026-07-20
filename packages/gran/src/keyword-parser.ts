/**
 * Normalize inbound WhatsApp/SMS text → keyword action (S3-12).
 * Spec: wiki/ux/whatsapp-templates.md
 */

export type KeywordActionType =
  | "confirm_read"
  | "submit_assignment"
  | "help"
  | "stop"
  | "resume"
  | "quiz"
  | "progress"
  | "cert"
  | "unknown"
  | "tutor";

export interface KeywordAction {
  type: KeywordActionType;
  /** Original trimmed text */
  raw: string;
}

const CONFIRM_READ = new Set(["1", "READ", "YES"]);
const SUBMIT_ASSIGNMENT = new Set(["DONE"]);
const HELP = new Set(["HELP"]);
const STOP = new Set(["STOP", "PAUSE"]);
const RESUME = new Set(["RESUME", "START"]);
const QUIZ = new Set(["QUIZ"]);
const PROGRESS = new Set(["PROGRESS"]);
const CERT = new Set(["CERT"]);

/** Collapse whitespace and uppercase for keyword matching. */
export function normalizeKeywordText(text: string): string {
  return text.trim().replace(/\s+/g, " ").toUpperCase();
}

export function parseKeyword(text: string): KeywordAction {
  const raw = text.trim();
  const normalized = normalizeKeywordText(text);

  if (normalized === "" || CONFIRM_READ.has(normalized)) {
    // Empty alone is unknown; "1"/"READ"/"YES" confirm
    if (CONFIRM_READ.has(normalized)) {
      return { type: "confirm_read", raw };
    }
    return { type: "unknown", raw };
  }

  if (SUBMIT_ASSIGNMENT.has(normalized)) return { type: "submit_assignment", raw };
  if (HELP.has(normalized)) return { type: "help", raw };
  if (STOP.has(normalized)) return { type: "stop", raw };
  if (RESUME.has(normalized)) return { type: "resume", raw };
  if (QUIZ.has(normalized)) return { type: "quiz", raw };
  if (PROGRESS.has(normalized)) return { type: "progress", raw };
  if (CERT.has(normalized)) return { type: "cert", raw };

  return { type: "unknown", raw };
}
