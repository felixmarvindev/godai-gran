import { NotFoundError, ValidationError } from "@godai/platform-kernel";
import type { MessageChannel } from "@prisma/client";
import type { CourseRepository } from "./course-repository.js";
import type { EnrolmentRepository } from "./enrolment-repository.js";
import type { LessonLogRepository } from "./lesson-log-repository.js";
import type { LessonRepository } from "./lesson-repository.js";
import { isWeekdayInTimeZone, LESSON_SCHEDULE_TZ } from "./lesson-schedule.js";
import type { EnrolmentDto, LessonDto, LessonLogDto } from "./types.js";

export type LessonDeliverySkipReason = "weekend" | "paused" | "completed" | "not_active";

export type LessonDeliveryResult =
  | {
      status: "delivered";
      enrolment: EnrolmentDto;
      lesson: LessonDto;
      log: LessonLogDto;
      advanced: boolean;
    }
  | {
      status: "already_delivered";
      enrolment: EnrolmentDto;
      lesson: LessonDto;
      log: LessonLogDto;
      advanced: boolean;
    }
  | {
      status: "skipped";
      reason: LessonDeliverySkipReason;
      enrolment: EnrolmentDto;
    };

export type DeliverLessonOptions = {
  channel: MessageChannel;
  /** When true (cron), skip Sat/Sun in `timeZone`. Manual dispatch sets false. */
  respectWeekdaySchedule?: boolean;
  timeZone?: string;
  now?: Date;
  providerId?: string | null;
};

/**
 * Select next published lesson for an enrolment, write lesson_logs, advance cursor.
 * Channel routing / outbox flush is S4-04+.
 */
export class LessonDeliveryService {
  constructor(
    private readonly courses: CourseRepository,
    private readonly enrolments: EnrolmentRepository,
    private readonly lessons: LessonRepository,
    private readonly lessonLogs: LessonLogRepository
  ) {}

  async deliverForEnrolment(
    enrolmentId: string,
    options: DeliverLessonOptions
  ): Promise<LessonDeliveryResult> {
    const enrolment = await this.enrolments.findById(enrolmentId);
    if (!enrolment) {
      throw new NotFoundError("Enrolment not found");
    }
    return this.deliver(enrolment, options);
  }

  async deliverForUser(
    userId: string,
    options: DeliverLessonOptions
  ): Promise<LessonDeliveryResult> {
    const enrolment = await this.enrolments.getActiveEnrolment(userId);
    if (!enrolment) {
      const paused = await this.enrolments.getPausedEnrolment(userId);
      if (paused) {
        return { status: "skipped", reason: "paused", enrolment: paused };
      }
      throw new NotFoundError("No active enrolment for user");
    }
    return this.deliver(enrolment, options);
  }

  private async deliver(
    enrolment: EnrolmentDto,
    options: DeliverLessonOptions
  ): Promise<LessonDeliveryResult> {
    if (enrolment.status === "paused") {
      return { status: "skipped", reason: "paused", enrolment };
    }
    if (enrolment.status === "completed") {
      return { status: "skipped", reason: "completed", enrolment };
    }
    if (enrolment.status !== "active") {
      return { status: "skipped", reason: "not_active", enrolment };
    }

    const now = options.now ?? new Date();
    const timeZone = options.timeZone ?? LESSON_SCHEDULE_TZ;
    if (options.respectWeekdaySchedule && !isWeekdayInTimeZone(now, timeZone)) {
      return { status: "skipped", reason: "weekend", enrolment };
    }

    const course = await this.courses.findCourseById(enrolment.courseId);
    if (!course) {
      throw new NotFoundError("Course not found");
    }

    const lesson = await this.lessons.getLessonForEnrolment(enrolment);
    if (!lesson) {
      throw new ValidationError(
        `No published lesson for enrolment cursor (lesson ${enrolment.currentLesson})`
      );
    }

    const existing = await this.lessonLogs.findByUserLessonChannel(
      enrolment.userId,
      lesson.id,
      options.channel
    );

    if (existing?.deliveredAt) {
      return {
        status: "already_delivered",
        enrolment,
        lesson,
        log: existing,
        advanced: false,
      };
    }

    const log =
      existing ??
      (await this.lessonLogs.createDeliveryLog({
        userId: enrolment.userId,
        lessonId: lesson.id,
        channel: options.channel,
        providerId: options.providerId ?? null,
        deliveredAt: null,
      }));

    if (log.deliveredAt) {
      return {
        status: "already_delivered",
        enrolment,
        lesson,
        log,
        advanced: false,
      };
    }

    const deliveredLog = await this.lessonLogs.markDelivered(
      log.id,
      now,
      options.providerId ?? null
    );

    const next = computeNextProgress(enrolment, lesson, course.totalLessons);
    const updated = await this.enrolments.updateProgress(enrolment.id, next);

    return {
      status: "delivered",
      enrolment: updated,
      lesson,
      log: deliveredLog,
      advanced: true,
    };
  }
}

/** After delivering `lesson`, move cursor to the next lesson (bump week after Friday). */
export function computeNextProgress(
  enrolment: Pick<EnrolmentDto, "currentWeek">,
  lesson: Pick<LessonDto, "lessonNumber" | "weekNumber" | "dayOfWeek">,
  totalLessons: number
): { currentLesson: number; currentWeek: number; status: "active" | "completed" } {
  if (lesson.lessonNumber >= totalLessons) {
    return {
      currentLesson: lesson.lessonNumber,
      currentWeek: lesson.weekNumber,
      status: "completed",
    };
  }

  const currentLesson = lesson.lessonNumber + 1;
  const currentWeek = lesson.dayOfWeek === 5 ? lesson.weekNumber + 1 : enrolment.currentWeek;

  return {
    currentLesson,
    currentWeek,
    status: "active",
  };
}
