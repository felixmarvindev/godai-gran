/** Port for USSD Read Today's Lesson (S4-11). Implemented in apps/api. */

export type UssdTodaysLesson = {
  lessonId: string;
  title: string;
  weekNumber: number;
  dayOfWeek: number;
  /** Pre-chunked body screens (≤5, each sized for footer + ≤182 total). */
  screens: string[];
  alreadyConfirmed: boolean;
};

export interface UssdLessonPort {
  getTodaysLesson(userId: string): Promise<UssdTodaysLesson | null>;
  /** Confirm read on latest delivered lesson log. Returns false if nothing to confirm. */
  confirmRead(userId: string): Promise<boolean>;
}
