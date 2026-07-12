export type UssdCatalogCategory = {
  name: string;
};

export type UssdCatalogCourse = {
  id: string;
  title: string;
  listLabel: string;
};

export type UssdCatalogCourseDetail = {
  id: string;
  title: string;
  detailPrompt: string;
};

/** Catalog + prompt formatting for enrolment USSD (implemented in apps/api via @godai/gran). */
export interface UssdEnrolmentCatalogPort {
  listCategories(): Promise<UssdCatalogCategory[]>;
  formatCategoryMenu(categories: UssdCatalogCategory[]): string;
  listCoursesInCategory(category: string): Promise<UssdCatalogCourse[]>;
  formatCourseMenu(courses: UssdCatalogCourse[]): string;
  getCourseDetail(courseId: string): Promise<UssdCatalogCourseDetail | null>;
}

export type UssdEnrolmentErrorCode = "already_enrolled" | "unavailable";

export class UssdEnrolmentError extends Error {
  constructor(
    readonly code: UssdEnrolmentErrorCode,
    message: string
  ) {
    super(message);
    this.name = "UssdEnrolmentError";
  }
}

export interface UssdEnrolmentServicePort {
  enrol(userId: string, courseId: string): Promise<void>;
}

/** Active enrolment summary for entry routing + main menu header. */
export type UssdActiveEnrolmentSummary = {
  courseTitle: string;
  currentWeek: number;
  currentLesson: number;
  totalLessons: number;
};

export interface UssdEnrolmentLookup {
  getActiveEnrolment(userId: string): Promise<UssdActiveEnrolmentSummary | null>;
  getPausedEnrolment(userId: string): Promise<UssdActiveEnrolmentSummary | null>;
  /** Resume paused enrolment → active; returns summary for main menu. */
  resumePausedEnrolment(userId: string): Promise<UssdActiveEnrolmentSummary | null>;
}
