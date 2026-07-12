/** SMS body builders for milestone templates (Sprint 3). */

export function firstNameFromFullName(fullName: string | null | undefined): string {
  if (!fullName) return "there";
  const token = fullName.trim().split(/\s+/)[0];
  return token && token.length > 0 ? token : "there";
}

export function buildOtpSms(code: string): string {
  return `GRAN OTP: ${code}. Valid 10 min. Do not share. Dial *384# if you did not request this.`;
}

export function buildRegistrationWelcomeSms(input: { fullName: string; userType: string }): string {
  const name = firstNameFromFullName(input.fullName);
  return `Hello ${name}! You are registered on GRAN (${input.userType}). Dial *384# to enrol. Reply HELP or STOP.`;
}

export function buildEnrolmentConfirmationSms(input: {
  fullName: string;
  courseTitle: string;
  durationLabel: string;
}): string {
  const name = firstNameFromFullName(input.fullName);
  return `Great news, ${name}! Enrolled in ${input.courseTitle} (${input.durationLabel}). Dial *384# for lessons. First lesson Mon–Fri 8:00 AM.`;
}

export function buildLessonsPausedSms(fullName: string): string {
  const name = firstNameFromFullName(fullName);
  return `${name}, GRAN lessons paused. Reply START or RESUME when ready, or dial *384#.`;
}

export function buildLessonsResumedSms(fullName: string): string {
  const name = firstNameFromFullName(fullName);
  return `Welcome back, ${name}! GRAN lessons will continue on the next scheduled day. Dial *384# anytime.`;
}

/** Daily lesson SMS (prefer ≤320 chars; truncates long bodies). */
export function buildLessonDeliverySms(input: {
  fullName: string;
  weekNumber: number;
  dayOfWeek: number;
  title: string;
  bodyText: string;
}): string {
  const name = firstNameFromFullName(input.fullName);
  const header = `${name}, GRAN W${input.weekNumber}D${input.dayOfWeek}: ${input.title}`;
  const cta = "Reply 1 when read. Dial *384#";
  const budget = 320 - header.length - cta.length - 2;
  const body =
    input.bodyText.length <= budget
      ? input.bodyText
      : `${input.bodyText.slice(0, Math.max(0, budget - 1)).trimEnd()}…`;
  return `${header}\n${body}\n${cta}`;
}

/** WhatsApp outbox body until Meta template send (S4-08) substitutes vars. */
export function buildLessonDeliveryWhatsAppBody(input: {
  weekNumber: number;
  dayOfWeek: number;
  title: string;
  bodyText: string;
}): string {
  return `Week ${input.weekNumber} Day ${input.dayOfWeek}: ${input.title}\n\n${input.bodyText}\n\nReply 1 when you have read this lesson.`;
}
