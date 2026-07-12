import type { PrismaClient } from "@prisma/client";
import type { EnrolmentCreatedEvent } from "@godai/gran";
import {
  buildEnrolmentConfirmationSms,
  buildLessonsPausedSms,
  buildLessonsResumedSms,
  buildOtpSms,
  buildRegistrationWelcomeSms,
} from "@godai/gran";
import type { SmsAdapter } from "@godai/channels";
import type { SmsAllowlistPolicy } from "./sms-allowlist.js";
import { enqueueAndSendSms } from "./sms-outbox.js";

export function createSmsNotificationHooks(
  prisma: PrismaClient,
  adapter: SmsAdapter | null,
  allowlistPolicy: SmsAllowlistPolicy
) {
  const sendOpts = { allowlistPolicy };

  return {
    async onOtpIssued(msisdn: string, code: string): Promise<void> {
      const hourBucket = Math.floor(Date.now() / (60 * 60 * 1000));
      await enqueueAndSendSms(
        prisma,
        adapter,
        {
          msisdn,
          body: buildOtpSms(code),
          templateId: "gran_otp_v1",
          idempotencyKey: `otp:${msisdn}:${hourBucket}:${code}`,
        },
        sendOpts
      );
    },

    async onRegistrationComplete(user: {
      id: string;
      msisdn: string;
      fullName: string;
      userType: string;
    }): Promise<void> {
      await enqueueAndSendSms(
        prisma,
        adapter,
        {
          msisdn: user.msisdn,
          body: buildRegistrationWelcomeSms({
            fullName: user.fullName,
            userType: user.userType,
          }),
          templateId: "gran_registration_welcome_v1",
          idempotencyKey: `reg-welcome:${user.id}`,
        },
        sendOpts
      );
    },

    async onEnrolmentCreated(event: EnrolmentCreatedEvent): Promise<void> {
      const user = await prisma.user.findUnique({ where: { id: event.userId } });
      if (!user) return;
      const course = await prisma.course.findUnique({ where: { id: event.courseId } });
      const weeks = course?.durationWeeks ?? 10;
      await enqueueAndSendSms(
        prisma,
        adapter,
        {
          msisdn: user.msisdn,
          body: buildEnrolmentConfirmationSms({
            fullName: user.fullName,
            courseTitle: event.courseTitle,
            durationLabel: `${weeks} weeks`,
          }),
          templateId: "gran_enrolment_confirmation_v1",
          idempotencyKey: `enrol-confirm:${event.enrolmentId}`,
        },
        sendOpts
      );
    },

    async onLessonsPaused(userId: string): Promise<void> {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) return;
      const day = new Date().toISOString().slice(0, 10);
      await enqueueAndSendSms(
        prisma,
        adapter,
        {
          msisdn: user.msisdn,
          body: buildLessonsPausedSms(user.fullName),
          templateId: "gran_lessons_paused_v1",
          idempotencyKey: `pause:${userId}:${day}`,
        },
        sendOpts
      );
    },

    async onLessonsResumed(userId: string): Promise<void> {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) return;
      const day = new Date().toISOString().slice(0, 10);
      await enqueueAndSendSms(
        prisma,
        adapter,
        {
          msisdn: user.msisdn,
          body: buildLessonsResumedSms(user.fullName),
          templateId: "gran_lessons_resumed_v1",
          idempotencyKey: `resume:${userId}:${day}`,
        },
        sendOpts
      );
    },
  };
}

export type SmsNotificationHooks = ReturnType<typeof createSmsNotificationHooks>;
