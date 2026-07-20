import { describe, expect, it } from "vitest";
import {
  buildEnrolmentConfirmationSms,
  buildLessonDeliverySms,
  buildLessonDeliveryTemplatePayload,
  buildLessonReminderSms,
  buildLessonReminderTemplatePayload,
  buildOtpSms,
  buildQuizResultFailSms,
  buildQuizResultPassTemplatePayload,
  buildQuizReminderSms,
  buildQuizReminderTemplatePayload,
  buildQuizUnlockSms,
  buildQuizUnlockTemplatePayload,
  buildRegistrationWelcomeSms,
  buildReengagementTemplatePayload,
  firstNameFromFullName,
  parseWhatsAppOutboxBody,
  serializeWhatsAppOutboxBody,
  WHATSAPP_LESSON_BODY_MAX,
} from "./sms-copy.js";
import { lessonReminderCutoff, LESSON_REMINDER_DAYS } from "./lesson-channel-router.js";

describe("sms-copy", () => {
  it("extracts first name", () => {
    expect(firstNameFromFullName("Jane Muranga")).toBe("Jane");
  });

  it("builds OTP SMS", () => {
    expect(buildOtpSms("1234")).toContain("1234");
  });

  it("builds registration welcome", () => {
    expect(
      buildRegistrationWelcomeSms({ fullName: "Jane Muranga", userType: "smallholder" })
    ).toContain("Jane");
  });

  it("builds enrolment confirmation", () => {
    const body = buildEnrolmentConfirmationSms({
      fullName: "Jane Muranga",
      courseTitle: "Commercial Avocado Farming",
      durationLabel: "10 weeks",
    });
    expect(body).toContain("Enrolled");
    expect(body).toContain("Jane");
  });

  it("builds lesson delivery SMS under 320 chars with CTA", () => {
    const body = buildLessonDeliverySms({
      fullName: "Jane Muranga",
      weekNumber: 1,
      dayOfWeek: 1,
      title: "Intro",
      bodyText: "Plant healthy seedlings in well-drained soils for better yields.",
    });
    expect(body.length).toBeLessThanOrEqual(320);
    expect(body).toContain("Reply 1");
    expect(body).toContain("W1D1");
  });

  it("builds WA template payload within 1024 chars", () => {
    const long = "x".repeat(5000);
    const payload = buildLessonDeliveryTemplatePayload({
      fullName: "Jane Muranga",
      weekNumber: 1,
      dayOfWeek: 1,
      title: "Intro",
      bodyText: long,
    });
    expect(payload.preview.length).toBeLessThanOrEqual(WHATSAPP_LESSON_BODY_MAX);
    expect(payload.bodyParameters).toHaveLength(4);
    expect(payload.templateName).toBe("gran_lesson_delivery_v1");
  });

  it("builds lesson reminder SMS and WA template (3 vars)", () => {
    const sms = buildLessonReminderSms({
      fullName: "Jane Muranga",
      weekNumber: 1,
      dayOfWeek: 1,
      title: "Intro",
    });
    expect(sms).toContain("Jane");
    expect(sms).toContain("W1D1");
    const wa = buildLessonReminderTemplatePayload({
      fullName: "Jane Muranga",
      weekNumber: 1,
      dayOfWeek: 1,
      title: "Intro",
    });
    expect(wa.templateName).toBe("gran_lesson_reminder_v1");
    expect(wa.bodyParameters).toEqual(["Jane", "Intro", "Week 1 Day 1"]);
  });

  it("builds quiz unlock SMS and WA template", () => {
    const sms = buildQuizUnlockSms({
      fullName: "Jane Muranga",
      weekNumber: 1,
      courseTitle: "Commercial Avocado Farming",
    });
    expect(sms).toContain("quiz unlocked");
    const wa = buildQuizUnlockTemplatePayload({
      fullName: "Jane Muranga",
      weekNumber: 1,
      courseTitle: "Commercial Avocado Farming",
    });
    expect(wa.templateName).toBe("gran_quiz_unlock_v1");
    expect(wa.bodyParameters).toEqual(["Jane", "1", "Commercial Avocado Farming"]);
    expect(parseWhatsAppOutboxBody(serializeWhatsAppOutboxBody(wa))?.templateName).toBe(
      "gran_quiz_unlock_v1"
    );
  });

  it("builds quiz result pass/fail copy", () => {
    const pass = buildQuizResultPassTemplatePayload({
      fullName: "Jane Muranga",
      weekNumber: 1,
      score: 4,
      nextWeek: 2,
    });
    expect(pass.bodyParameters).toEqual(["Jane", "1", "4/5", "2"]);
    const failSms = buildQuizResultFailSms({
      fullName: "Jane Muranga",
      weekNumber: 1,
      score: 2,
      attemptsRemaining: 1,
    });
    expect(failSms).toContain("1 retake left");
  });

  it("builds quiz reminder SMS and WA template", () => {
    const sms = buildQuizReminderSms({ fullName: "Jane Muranga", weekNumber: 2 });
    expect(sms).toContain("Week 2 quiz waiting");
    const wa = buildQuizReminderTemplatePayload({ fullName: "Jane Muranga", weekNumber: 2 });
    expect(wa.templateName).toBe("gran_quiz_reminder_v1");
    expect(wa.bodyParameters).toEqual(["Jane", "2"]);
    expect(parseWhatsAppOutboxBody(serializeWhatsAppOutboxBody(wa))?.templateName).toBe(
      "gran_quiz_reminder_v1"
    );
  });

  it("builds re-engagement WA template (S9-03)", () => {
    const wa = buildReengagementTemplatePayload({
      fullName: "Jane Muranga",
      courseName: "Commercial Avocado Farming",
      weekNumber: 3,
      lessonsRemaining: 12,
    });
    expect(wa.templateName).toBe("gran_reengagement_v1");
    expect(wa.bodyParameters).toEqual(["Jane", "Commercial Avocado Farming", "3", "12"]);
    expect(parseWhatsAppOutboxBody(serializeWhatsAppOutboxBody(wa))?.templateName).toBe(
      "gran_reengagement_v1"
    );
  });

  it("computes reminder cutoff 3 days before now", () => {
    const now = new Date("2026-07-13T05:00:00.000Z");
    expect(LESSON_REMINDER_DAYS).toBe(3);
    expect(lessonReminderCutoff(now).toISOString()).toBe("2026-07-10T05:00:00.000Z");
  });
});
