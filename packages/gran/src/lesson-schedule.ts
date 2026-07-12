/**
 * Weekday helpers for lesson scheduler (Africa/Nairobi default).
 */

export const LESSON_SCHEDULE_TZ = "Africa/Nairobi" as const;

/** Mon–Fri in the given IANA timezone (Sat/Sun → false). */
export function isWeekdayInTimeZone(date: Date, timeZone: string = LESSON_SCHEDULE_TZ): boolean {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(date);
  return weekday !== "Sat" && weekday !== "Sun";
}
