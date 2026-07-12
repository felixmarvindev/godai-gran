/** Port for USSD My Progress (S5-10). Implemented in apps/api. */

export type UssdProgressSummary = {
  courseTitle: string;
  currentWeek: number;
  currentLesson: number;
  totalLessons: number;
  lessonsDelivered: number;
  lessonsConfirmed: number;
  quizzesPassed: number;
  quizzesAttempted: number;
  assignmentsSubmitted: number;
  avgBestScorePct: number | null;
};

export type UssdProgressLookup =
  { status: "ok"; progress: UssdProgressSummary } | { status: "no_enrolment" };

export interface UssdProgressPort {
  getProgress(userId: string): Promise<UssdProgressLookup>;
}
