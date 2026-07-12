import type { MessageChannel } from "@prisma/client";

/**
 * Prefer WhatsApp when the learner opted in; otherwise SMS (OQ-18 / sms-fallback.md).
 * Milestone SMS (OTP, enrolment) is separate and always SMS.
 */
export function resolveLessonPushChannel(whatsappOptedIn: boolean): MessageChannel {
  return whatsappOptedIn ? "whatsapp" : "sms";
}

export const LESSON_DELIVERY_TEMPLATE_ID = "gran_lesson_delivery_v1" as const;

export function lessonDeliveryIdempotencyKey(
  userId: string,
  lessonId: string,
  channel: MessageChannel | "sms-fallback"
): string {
  return `lesson:${userId}:${lessonId}:${channel}`;
}
