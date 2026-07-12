import { describe, expect, it } from "vitest";
import {
  buildEnrolmentConfirmationSms,
  buildLessonDeliverySms,
  buildLessonDeliveryTemplatePayload,
  buildOtpSms,
  buildRegistrationWelcomeSms,
  firstNameFromFullName,
  WHATSAPP_LESSON_BODY_MAX,
} from "./sms-copy.js";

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
});
