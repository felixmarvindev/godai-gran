import { describe, expect, it } from "vitest";
import {
  buildEnrolmentConfirmationSms,
  buildOtpSms,
  buildRegistrationWelcomeSms,
  firstNameFromFullName,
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
});
