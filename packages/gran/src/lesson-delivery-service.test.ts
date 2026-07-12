import { describe, expect, it, vi } from "vitest";
import { NotFoundError, ValidationError } from "@godai/platform-kernel";
import { computeNextProgress, LessonDeliveryService } from "./lesson-delivery-service.js";
import { isWeekdayInTimeZone } from "./lesson-schedule.js";
import type { CourseRepository } from "./course-repository.js";
import type { EnrolmentRepository } from "./enrolment-repository.js";
import type { LessonLogRepository } from "./lesson-log-repository.js";
import type { LessonRepository } from "./lesson-repository.js";
import type { EnrolmentDto, LessonDto, LessonLogDto } from "./types.js";

const now = new Date("2026-07-13T05:00:00.000Z"); // Monday 08:00 EAT

const enrolment: EnrolmentDto = {
  id: "enr-1",
  userId: "user-1",
  courseId: "course-1",
  currentWeek: 1,
  currentLesson: 1,
  status: "active",
  createdAt: now,
  updatedAt: now,
};

const lesson: LessonDto = {
  id: "lesson-1",
  courseId: "course-1",
  weekNumber: 1,
  lessonNumber: 1,
  dayOfWeek: 1,
  verticalId: "vert-1",
  title: "Lesson 1",
  bodyText: "Body",
  contentType: "text",
  mediaUrl: null,
  ussdScreens: null,
  templateLogicalId: "gran_lesson_delivery_v1",
  status: "published",
  publishedAt: now,
  version: 1,
  createdAt: now,
  updatedAt: now,
};

const fridayLesson: LessonDto = {
  ...lesson,
  id: "lesson-5",
  lessonNumber: 5,
  dayOfWeek: 5,
  title: "Lesson 5",
};

function courseRepo(): CourseRepository {
  return {
    findCourseById: vi.fn().mockResolvedValue({
      id: "course-1",
      totalLessons: 50,
      status: "published",
    }),
  } as unknown as CourseRepository;
}

describe("computeNextProgress", () => {
  it("advances lesson within the same week", () => {
    expect(computeNextProgress(enrolment, lesson, 50)).toEqual({
      currentLesson: 2,
      currentWeek: 1,
      status: "active",
    });
  });

  it("bumps week after Friday (day 5)", () => {
    expect(computeNextProgress(enrolment, fridayLesson, 50)).toEqual({
      currentLesson: 6,
      currentWeek: 2,
      status: "active",
    });
  });

  it("marks completed on final lesson", () => {
    const last = { ...lesson, lessonNumber: 50, weekNumber: 10, dayOfWeek: 5 };
    expect(computeNextProgress(enrolment, last, 50)).toEqual({
      currentLesson: 50,
      currentWeek: 10,
      status: "completed",
    });
  });
});

describe("isWeekdayInTimeZone", () => {
  it("treats Monday EAT as weekday", () => {
    expect(isWeekdayInTimeZone(new Date("2026-07-13T05:00:00.000Z"), "Africa/Nairobi")).toBe(true);
  });

  it("treats Saturday EAT as weekend", () => {
    expect(isWeekdayInTimeZone(new Date("2026-07-11T10:00:00.000Z"), "Africa/Nairobi")).toBe(false);
  });
});

describe("LessonDeliveryService", () => {
  it("delivers lesson, writes log, advances cursor", async () => {
    const updated = { ...enrolment, currentLesson: 2 };
    const log: LessonLogDto = {
      id: "log-1",
      userId: "user-1",
      lessonId: "lesson-1",
      channel: "sms",
      providerId: null,
      deliveredAt: null,
      readConfirmedAt: null,
      createdAt: now,
    };
    const delivered: LessonLogDto = { ...log, deliveredAt: now };

    const enrolments = {
      findById: vi.fn().mockResolvedValue(enrolment),
      updateProgress: vi.fn().mockResolvedValue(updated),
    } as unknown as EnrolmentRepository;
    const lessons = {
      getLessonForEnrolment: vi.fn().mockResolvedValue(lesson),
    } as unknown as LessonRepository;
    const lessonLogs = {
      findByUserLessonChannel: vi.fn().mockResolvedValue(null),
      createDeliveryLog: vi.fn().mockResolvedValue(log),
      markDelivered: vi.fn().mockResolvedValue(delivered),
    } as unknown as LessonLogRepository;

    const service = new LessonDeliveryService(courseRepo(), enrolments, lessons, lessonLogs);

    const result = await service.deliverForEnrolment("enr-1", {
      channel: "sms",
      now,
      respectWeekdaySchedule: true,
    });

    expect(result.status).toBe("delivered");
    if (result.status === "delivered") {
      expect(result.advanced).toBe(true);
      expect(result.enrolment.currentLesson).toBe(2);
      expect(result.log.deliveredAt).toEqual(now);
    }
    expect(enrolments.updateProgress).toHaveBeenCalledWith("enr-1", {
      currentLesson: 2,
      currentWeek: 1,
      status: "active",
    });
  });

  it("skips weekend when respectWeekdaySchedule is true", async () => {
    const saturday = new Date("2026-07-11T10:00:00.000Z");
    const enrolments = {
      findById: vi.fn().mockResolvedValue(enrolment),
      updateProgress: vi.fn(),
    } as unknown as EnrolmentRepository;

    const service = new LessonDeliveryService(
      courseRepo(),
      enrolments,
      {} as LessonRepository,
      {} as LessonLogRepository
    );

    const result = await service.deliverForEnrolment("enr-1", {
      channel: "whatsapp",
      now: saturday,
      respectWeekdaySchedule: true,
    });

    expect(result).toEqual({
      status: "skipped",
      reason: "weekend",
      enrolment,
    });
    expect(enrolments.updateProgress).not.toHaveBeenCalled();
  });

  it("skips paused enrolments", async () => {
    const paused = { ...enrolment, status: "paused" as const };
    const enrolments = {
      findById: vi.fn().mockResolvedValue(paused),
    } as unknown as EnrolmentRepository;

    const service = new LessonDeliveryService(
      courseRepo(),
      enrolments,
      {} as LessonRepository,
      {} as LessonLogRepository
    );

    const result = await service.deliverForEnrolment("enr-1", {
      channel: "sms",
      now,
    });

    expect(result).toEqual({ status: "skipped", reason: "paused", enrolment: paused });
  });

  it("is idempotent when already delivered", async () => {
    const deliveredLog: LessonLogDto = {
      id: "log-1",
      userId: "user-1",
      lessonId: "lesson-1",
      channel: "whatsapp",
      providerId: null,
      deliveredAt: now,
      readConfirmedAt: null,
      createdAt: now,
    };
    const enrolments = {
      findById: vi.fn().mockResolvedValue(enrolment),
      updateProgress: vi.fn(),
    } as unknown as EnrolmentRepository;
    const lessons = {
      getLessonForEnrolment: vi.fn().mockResolvedValue(lesson),
    } as unknown as LessonRepository;
    const lessonLogs = {
      findByUserLessonChannel: vi.fn().mockResolvedValue(deliveredLog),
      createDeliveryLog: vi.fn(),
      markDelivered: vi.fn(),
    } as unknown as LessonLogRepository;

    const service = new LessonDeliveryService(courseRepo(), enrolments, lessons, lessonLogs);

    const result = await service.deliverForEnrolment("enr-1", {
      channel: "whatsapp",
      now,
    });

    expect(result.status).toBe("already_delivered");
    expect(enrolments.updateProgress).not.toHaveBeenCalled();
    expect(lessonLogs.createDeliveryLog).not.toHaveBeenCalled();
  });

  it("throws when published lesson missing", async () => {
    const enrolments = {
      findById: vi.fn().mockResolvedValue(enrolment),
    } as unknown as EnrolmentRepository;
    const lessons = {
      getLessonForEnrolment: vi.fn().mockResolvedValue(null),
    } as unknown as LessonRepository;

    const service = new LessonDeliveryService(
      courseRepo(),
      enrolments,
      lessons,
      {} as LessonLogRepository
    );

    await expect(
      service.deliverForEnrolment("enr-1", { channel: "sms", now })
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("deliverForUser skips when only paused enrolment exists", async () => {
    const paused = { ...enrolment, status: "paused" as const };
    const enrolments = {
      getActiveEnrolment: vi.fn().mockResolvedValue(null),
      getPausedEnrolment: vi.fn().mockResolvedValue(paused),
    } as unknown as EnrolmentRepository;

    const service = new LessonDeliveryService(
      courseRepo(),
      enrolments,
      {} as LessonRepository,
      {} as LessonLogRepository
    );

    const result = await service.deliverForUser("user-1", { channel: "sms", now });
    expect(result).toEqual({ status: "skipped", reason: "paused", enrolment: paused });
  });

  it("deliverForUser throws when no enrolment", async () => {
    const enrolments = {
      getActiveEnrolment: vi.fn().mockResolvedValue(null),
      getPausedEnrolment: vi.fn().mockResolvedValue(null),
    } as unknown as EnrolmentRepository;

    const service = new LessonDeliveryService(
      courseRepo(),
      enrolments,
      {} as LessonRepository,
      {} as LessonLogRepository
    );

    await expect(service.deliverForUser("user-1", { channel: "sms", now })).rejects.toBeInstanceOf(
      NotFoundError
    );
  });
});
