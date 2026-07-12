import { USSD_MENU_VERSION, type UssdSessionState } from "../ussd-session-store.js";
import { truncateUssdPrompt, USSD_MAX_PROMPT_CHARS } from "../registration/prompts.js";
import type { UssdTodaysLesson } from "./lesson-ports.js";

export const NAV_MID = "1. Continue\n2. Restart\n0. Menu";
export const NAV_LAST = "1. Confirm read\n2. Restart\n0. Menu";
export const NAV_LAST_CONFIRMED = "1. Done\n2. Restart\n0. Menu";

/** Worst-case nav length (Confirm read) for body budgeting. */
const NAV_MAX_LEN = Math.max(NAV_MID.length, NAV_LAST.length, NAV_LAST_CONFIRMED.length);

/** Short week/day label only — full titles steal body budget (≤182). */
export function lessonWeekDayLabel(weekNumber: number, dayOfWeek: number): string {
  return `W${weekNumber}D${dayOfWeek}`;
}

/**
 * Body chars available after short header + nav.
 * Multi-page reserves room for `W1D1 (1/5)\n`.
 */
export function ussdLessonBodyCharBudget(totalScreens = 5): number {
  const label = "W99D9"; // worst-case digits
  const header = totalScreens > 1 ? `${label} (${totalScreens}/${totalScreens})\n` : `${label}\n`;
  return Math.max(40, USSD_MAX_PROMPT_CHARS - header.length - NAV_MAX_LEN - 1);
}

export function formatLessonPageHeader(label: string, pageIndex: number, total: number): string {
  if (total > 1) {
    return `${label} (${pageIndex + 1}/${total})\n`;
  }
  return `${label}\n`;
}

/**
 * Format one lesson page ≤182 chars.
 * Header is week/day only (e.g. W1D1); body must already be budget-sized chunks.
 */
export function formatLessonPage(input: {
  screens: string[];
  pageIndex: number;
  /** Short label e.g. W1D1 — not the full lesson title */
  title?: string;
  alreadyConfirmed?: boolean;
}): string {
  const total = Math.max(1, Math.min(5, input.screens.length));
  const pageIndex = Math.min(Math.max(0, input.pageIndex), total - 1);
  const isLast = pageIndex >= total - 1;
  const nav = isLast ? (input.alreadyConfirmed ? NAV_LAST_CONFIRMED : NAV_LAST) : NAV_MID;
  const label = input.title?.trim() || "Lesson";
  const header = formatLessonPageHeader(label, pageIndex, total);
  const budget = USSD_MAX_PROMPT_CHARS - header.length - nav.length - 1;
  let body = input.screens[pageIndex] ?? "";
  if (body.length > budget) {
    body = `${body.slice(0, Math.max(0, budget - 1)).trimEnd()}…`;
  }
  return truncateUssdPrompt(`${header}${body}\n${nav}`);
}

export function createLessonSession(
  userId: string,
  lesson: UssdTodaysLesson,
  menuContext: UssdSessionState["context"] = {}
): UssdSessionState {
  const screens = lesson.screens.slice(0, 5);
  const title = lessonWeekDayLabel(lesson.weekNumber, lesson.dayOfWeek);
  return {
    flow: "lesson",
    screen: 1,
    menuVersion: USSD_MENU_VERSION,
    userId,
    context: {
      ...menuContext,
      lessonId: lesson.lessonId,
      lessonTitle: title,
      lessonScreens: screens,
      lessonPageIndex: 0,
      lessonAlreadyConfirmed: lesson.alreadyConfirmed,
    },
    updatedAt: new Date().toISOString(),
  };
}
