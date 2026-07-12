import type { MessageChannel } from "@prisma/client";

/**
 * Prefer WhatsApp when the learner opted in; otherwise SMS (OQ-18 / sms-fallback.md).
 * Milestone SMS (OTP, enrolment) is separate and always SMS.
 */
export function resolveLessonPushChannel(whatsappOptedIn: boolean): MessageChannel {
  return whatsappOptedIn ? "whatsapp" : "sms";
}

export const LESSON_DELIVERY_TEMPLATE_ID = "gran_lesson_delivery_v1" as const;
export const LESSON_REMINDER_TEMPLATE_ID = "gran_lesson_reminder_v1" as const;
export const QUIZ_UNLOCK_TEMPLATE_ID = "gran_quiz_unlock_v1" as const;
export const QUIZ_RESULT_PASS_TEMPLATE_ID = "gran_quiz_result_pass_v1" as const;
export const QUIZ_RESULT_FAIL_TEMPLATE_ID = "gran_quiz_result_fail_v1" as const;
export const QUIZ_REMINDER_TEMPLATE_ID = "gran_quiz_reminder_v1" as const;
export const CERTIFICATE_DELIVERY_TEMPLATE_ID = "gran_certificate_delivery_v1" as const;
export const CERTIFICATE_REMEDIAL_TEMPLATE_ID = "gran_certificate_remedial_v1" as const;

/** Days after delivery before an unconfirmed lesson gets a reminder (FR-03 / WA-05). */
export const LESSON_REMINDER_DAYS = 3 as const;

/** Days after quiz unlock before a not-yet-passed quiz gets a reminder (S5-09). */
export const QUIZ_REMINDER_DAYS = 3 as const;

export function lessonDeliveryIdempotencyKey(
  userId: string,
  lessonId: string,
  channel: MessageChannel | "sms-fallback"
): string {
  return `lesson:${userId}:${lessonId}:${channel}`;
}

export function lessonReminderIdempotencyKey(
  userId: string,
  lessonId: string,
  channel: MessageChannel | "sms-fallback"
): string {
  return `reminder:${userId}:${lessonId}:${channel}`;
}

export function quizUnlockIdempotencyKey(
  userId: string,
  courseId: string,
  weekNumber: number,
  channel: MessageChannel | "sms-fallback"
): string {
  return `quiz-unlock:${userId}:${courseId}:w${weekNumber}:${channel}`;
}

export function quizResultIdempotencyKey(
  userId: string,
  quizId: string,
  attemptNumber: number,
  channel: MessageChannel | "sms-fallback"
): string {
  return `quiz-result:${userId}:${quizId}:a${attemptNumber}:${channel}`;
}

export function quizReminderIdempotencyKey(
  userId: string,
  courseId: string,
  weekNumber: number,
  channel: MessageChannel | "sms-fallback"
): string {
  return `quiz-reminder:${userId}:${courseId}:w${weekNumber}:${channel}`;
}

export function certificateDeliveryIdempotencyKey(
  userId: string,
  courseId: string,
  channel: MessageChannel | "sms-fallback"
): string {
  return `cert-delivery:${userId}:${courseId}:${channel}`;
}

export function certificateRemedialIdempotencyKey(
  userId: string,
  courseId: string,
  channel: MessageChannel | "sms-fallback"
): string {
  return `cert-remedial:${userId}:${courseId}:${channel}`;
}

/** Cutoff: deliveries at or before this time are eligible for reminder. */
export function lessonReminderCutoff(now: Date, days: number = LESSON_REMINDER_DAYS): Date {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}

/** Cutoff: quiz unlocks at or before this time are eligible for reminder. */
export function quizReminderCutoff(now: Date, days: number = QUIZ_REMINDER_DAYS): Date {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}
