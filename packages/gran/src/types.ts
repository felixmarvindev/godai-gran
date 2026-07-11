import type { CourseStatus, EnrolmentStatus } from "@prisma/client";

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
