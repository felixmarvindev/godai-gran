import { USSD_MENU_VERSION, type UssdSessionState } from "../ussd-session-store.js";
import { truncateUssdPrompt, USSD_MAX_PROMPT_CHARS } from "../registration/prompts.js";
import type { UssdTodaysLesson } from "./lesson-ports.js";

const NAV_MID = "1. Continue\n2. Restart\n0. Menu";
const NAV_LAST = "1. Confirm read\n2. Restart\n0. Menu";
const NAV_LAST_CONFIRMED = "1. Done\n2. Restart\n0. Menu";

/**
 * Format one lesson page ≤182 chars (body truncated to leave room for nav).
 */
export function formatLessonPage(input: {
  screens: string[];
  pageIndex: number;
  title?: string;
  alreadyConfirmed?: boolean;
}): string {
  const total = Math.max(1, Math.min(5, input.screens.length));
  const pageIndex = Math.min(Math.max(0, input.pageIndex), total - 1);
  const isLast = pageIndex >= total - 1;
  const nav = isLast ? (input.alreadyConfirmed ? NAV_LAST_CONFIRMED : NAV_LAST) : NAV_MID;
  const header =
    total > 1
      ? `${input.title ? `${input.title}\n` : ""}(${pageIndex + 1}/${total})\n`
      : input.title
        ? `${input.title}\n`
        : "";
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
  const title = `W${lesson.weekNumber}D${lesson.dayOfWeek}: ${lesson.title}`;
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
