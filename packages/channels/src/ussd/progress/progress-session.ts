import { USSD_MENU_VERSION, type UssdSessionState } from "../ussd-session-store.js";
import { truncateUssdPrompt } from "../registration/prompts.js";
import type { UssdProgressSummary } from "./progress-ports.js";

/** Format My Progress within 182 chars (AS-10). */
export function formatProgressScreen(progress: UssdProgressSummary): string {
  const shortTitle = progress.courseTitle.replace(/^Commercial\s+/i, "");
  const avg = progress.avgBestScorePct !== null ? ` avg${progress.avgBestScorePct}%` : "";
  const lines = [
    "GRAN Progress",
    shortTitle,
    `Wk${progress.currentWeek} L${progress.currentLesson}/${progress.totalLessons}`,
    `Del ${progress.lessonsDelivered} Conf ${progress.lessonsConfirmed}`,
    `Quiz ${progress.quizzesPassed} pass${avg}`,
    `Assign ${progress.assignmentsSubmitted}`,
    "0. Menu",
  ];
  return truncateUssdPrompt(lines.join("\n"));
}

export function createProgressSession(
  userId: string,
  progress: UssdProgressSummary,
  menuContext: UssdSessionState["context"] = {}
): UssdSessionState {
  return {
    flow: "progress",
    screen: 1,
    menuVersion: USSD_MENU_VERSION,
    userId,
    context: {
      ...menuContext,
      progressSnapshot: progress,
    },
    updatedAt: new Date().toISOString(),
  };
}
