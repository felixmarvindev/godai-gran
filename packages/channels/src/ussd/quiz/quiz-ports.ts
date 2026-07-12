/** Port for USSD weekly quiz (S5-06). Implemented in apps/api. */

export type UssdQuizOptionView = {
  label: string;
  text: string;
};

export type UssdQuizQuestionView = {
  position: number;
  prompt: string;
  options: UssdQuizOptionView[];
};

export type UssdQuizReady = {
  weekNumber: number;
  quizId: string;
  courseTitle: string;
  attemptsRemaining: number;
  questions: UssdQuizQuestionView[];
};

export type UssdQuizLookupResult =
  | { status: "ready"; quiz: UssdQuizReady }
  | { status: "locked"; weekNumber: number; deliveredCount: number; needed: number }
  | { status: "already_passed"; weekNumber: number }
  | { status: "blocked"; weekNumber: number }
  | { status: "max_attempts"; weekNumber: number }
  | { status: "no_enrolment" }
  | { status: "not_found" };

export type UssdQuizSubmitResult = {
  score: number;
  passed: boolean;
  attemptsRemaining: number;
  blocked: boolean;
  weekAdvanced: boolean;
  weekNumber: number;
};

export interface UssdQuizPort {
  getQuizForUser(userId: string): Promise<UssdQuizLookupResult>;
  submitAnswers(
    userId: string,
    weekNumber: number,
    answers: string[]
  ): Promise<UssdQuizSubmitResult | { status: "error"; reason: string }>;
}
