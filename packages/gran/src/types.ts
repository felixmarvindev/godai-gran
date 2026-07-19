import type {
  CourseStatus,
  EnrolmentStatus,
  LessonStatus,
  MessageChannel,
  LessonContentType,
  QuizChannel,
} from "@prisma/client";

export type CourseDto = {
  id: string;
  verticalId: string;
  slug: string;
  title: string;
  category: string | null;
  durationWeeks: number;
  totalLessons: number;
  lessonsPerWeek: number;
  passMarkPct: number;
  minAssignments: number;
  status: CourseStatus;
  createdAt: Date;
  updatedAt: Date;
};

export type EnrolmentDto = {
  id: string;
  userId: string;
  courseId: string;
  currentWeek: number;
  currentLesson: number;
  status: EnrolmentStatus;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateEnrolmentInput = {
  userId: string;
  courseId: string;
  currentWeek?: number;
  currentLesson?: number;
  status?: EnrolmentStatus;
};

export type LessonDto = {
  id: string;
  courseId: string;
  weekNumber: number;
  lessonNumber: number;
  dayOfWeek: number;
  verticalId: string;
  title: string;
  bodyText: string;
  contentType: LessonContentType;
  mediaUrl: string | null;
  /** Pre-chunked USSD screens from DB (string[]), if present. */
  ussdScreens: string[] | null;
  templateLogicalId: string | null;
  status: LessonStatus;
  publishedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

export type LessonLogDto = {
  id: string;
  userId: string;
  lessonId: string;
  channel: MessageChannel;
  providerId: string | null;
  deliveredAt: Date | null;
  readConfirmedAt: Date | null;
  createdAt: Date;
};

export type CreateDeliveryLogInput = {
  userId: string;
  lessonId: string;
  channel: MessageChannel;
  providerId?: string | null;
  deliveredAt?: Date | null;
};

export type QuizOption = {
  label: string;
  text: string;
  isCorrect: boolean;
};

export type QuizDto = {
  id: string;
  courseId: string;
  weekNumber: number;
  createdAt: Date;
  updatedAt: Date;
};

export type QuizQuestionDto = {
  id: string;
  quizId: string;
  position: number;
  prompt: string;
  options: QuizOption[];
  createdAt: Date;
  updatedAt: Date;
};

export type QuizAttemptDto = {
  id: string;
  userId: string;
  quizId: string;
  score: number;
  passed: boolean;
  attemptNumber: number;
  channel: QuizChannel;
  answers: string[] | null;
  attemptedAt: Date;
};

export type CreateQuizAttemptInput = {
  userId: string;
  quizId: string;
  score: number;
  passed: boolean;
  attemptNumber: number;
  channel: QuizChannel;
  answers?: ReadonlyArray<string>;
  attemptedAt?: Date;
};
