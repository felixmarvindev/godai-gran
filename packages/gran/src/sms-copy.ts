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

/** Meta template body must stay ≤1024 chars after variable substitution (WA-03). */
export const WHATSAPP_LESSON_BODY_MAX = 1024 as const;

const LESSON_TEMPLATE_PREFIX = (name: string, weekLesson: string, title: string) =>
  `Good morning ${name}! ${weekLesson}: ${title} — `;
const LESSON_TEMPLATE_SUFFIX =
  "\n\nReply 1 when you have read this lesson. Dial *384# for USSD. Reply STOP to pause.";

export type LessonDeliveryTemplatePayload = {
  templateName: "gran_lesson_delivery_v1";
  languageCode: "en";
  bodyParameters: [string, string, string, string];
  preview: string;
};

/**
 * Build gran_lesson_delivery_v1 variables; truncates {{4}} so rendered body ≤1024.
 */
export function buildLessonDeliveryTemplatePayload(input: {
  fullName: string;
  weekNumber: number;
  dayOfWeek: number;
  title: string;
  bodyText: string;
}): LessonDeliveryTemplatePayload {
  const name = firstNameFromFullName(input.fullName);
  const weekLesson = `Week ${input.weekNumber} Day ${input.dayOfWeek}`;
  const title = input.title;
  const prefix = LESSON_TEMPLATE_PREFIX(name, weekLesson, title);
  const budget = WHATSAPP_LESSON_BODY_MAX - prefix.length - LESSON_TEMPLATE_SUFFIX.length;
  const body =
    input.bodyText.length <= budget
      ? input.bodyText
      : `${input.bodyText.slice(0, Math.max(0, budget - 1)).trimEnd()}…`;

  const preview = `${prefix}${body}${LESSON_TEMPLATE_SUFFIX}`;
  return {
    templateName: "gran_lesson_delivery_v1",
    languageCode: "en",
    bodyParameters: [name, weekLesson, title, body],
    preview,
  };
}

export type LessonReminderTemplatePayload = {
  templateName: "gran_lesson_reminder_v1";
  languageCode: "en";
  bodyParameters: [string, string, string];
  preview: string;
};

export type QuizUnlockTemplatePayload = {
  templateName: "gran_quiz_unlock_v1";
  languageCode: "en";
  bodyParameters: [string, string, string];
  preview: string;
};

export type QuizResultPassTemplatePayload = {
  templateName: "gran_quiz_result_pass_v1";
  languageCode: "en";
  bodyParameters: [string, string, string, string];
  preview: string;
};

export type QuizResultFailTemplatePayload = {
  templateName: "gran_quiz_result_fail_v1";
  languageCode: "en";
  bodyParameters: [string, string, string, string];
  preview: string;
};

export type QuizReminderTemplatePayload = {
  templateName: "gran_quiz_reminder_v1";
  languageCode: "en";
  bodyParameters: [string, string];
  preview: string;
};

export type CertificateDeliveryTemplatePayload = {
  templateName: "gran_certificate_delivery_v1";
  languageCode: "en";
  bodyParameters: [string, string, string, string];
  preview: string;
};

export type ReengagementTemplatePayload = {
  templateName: "gran_reengagement_v1";
  languageCode: "en";
  bodyParameters: [string, string, string, string];
  preview: string;
};

export type WhatsAppTemplatePayload =
  | LessonDeliveryTemplatePayload
  | LessonReminderTemplatePayload
  | QuizUnlockTemplatePayload
  | QuizResultPassTemplatePayload
  | QuizResultFailTemplatePayload
  | QuizReminderTemplatePayload
  | CertificateDeliveryTemplatePayload
  | ReengagementTemplatePayload;

export function serializeWhatsAppOutboxBody(payload: WhatsAppTemplatePayload): string {
  return JSON.stringify(payload);
}

export function parseWhatsAppOutboxBody(body: string): WhatsAppTemplatePayload | null {
  try {
    const parsed = JSON.parse(body) as unknown;
    if (typeof parsed !== "object" || parsed === null) return null;
    const obj = parsed as Record<string, unknown>;
    if (
      !Array.isArray(obj.bodyParameters) ||
      !obj.bodyParameters.every((p) => typeof p === "string")
    ) {
      return null;
    }
    const params = obj.bodyParameters as string[];
    const preview = typeof obj.preview === "string" ? obj.preview : body;
    if (obj.templateName === "gran_lesson_delivery_v1" && params.length === 4) {
      return {
        templateName: "gran_lesson_delivery_v1",
        languageCode: "en",
        bodyParameters: params as [string, string, string, string],
        preview,
      };
    }
    if (obj.templateName === "gran_lesson_reminder_v1" && params.length === 3) {
      return {
        templateName: "gran_lesson_reminder_v1",
        languageCode: "en",
        bodyParameters: params as [string, string, string],
        preview,
      };
    }
    if (obj.templateName === "gran_quiz_unlock_v1" && params.length === 3) {
      return {
        templateName: "gran_quiz_unlock_v1",
        languageCode: "en",
        bodyParameters: params as [string, string, string],
        preview,
      };
    }
    if (obj.templateName === "gran_quiz_result_pass_v1" && params.length === 4) {
      return {
        templateName: "gran_quiz_result_pass_v1",
        languageCode: "en",
        bodyParameters: params as [string, string, string, string],
        preview,
      };
    }
    if (obj.templateName === "gran_quiz_result_fail_v1" && params.length === 4) {
      return {
        templateName: "gran_quiz_result_fail_v1",
        languageCode: "en",
        bodyParameters: params as [string, string, string, string],
        preview,
      };
    }
    if (obj.templateName === "gran_quiz_reminder_v1" && params.length === 2) {
      return {
        templateName: "gran_quiz_reminder_v1",
        languageCode: "en",
        bodyParameters: params as [string, string],
        preview,
      };
    }
    if (obj.templateName === "gran_certificate_delivery_v1" && params.length === 4) {
      return {
        templateName: "gran_certificate_delivery_v1",
        languageCode: "en",
        bodyParameters: params as [string, string, string, string],
        preview,
      };
    }
    if (obj.templateName === "gran_reengagement_v1" && params.length === 4) {
      return {
        templateName: "gran_reengagement_v1",
        languageCode: "en",
        bodyParameters: params as [string, string, string, string],
        preview,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/** SMS for 3-day unconfirmed lesson reminder (WA-05 / FR-03). */
export function buildLessonReminderSms(input: {
  fullName: string;
  weekNumber: number;
  dayOfWeek: number;
  title: string;
}): string {
  const name = firstNameFromFullName(input.fullName);
  const weekLesson = `W${input.weekNumber}D${input.dayOfWeek}`;
  return `Hi ${name}, please confirm reading ${weekLesson}: ${input.title}. Reply 1 or dial *384# to re-read.`;
}

/**
 * Build gran_lesson_reminder_v1 variables: {{1}} name, {{2}} title, {{3}} week/lesson.
 */
export function buildLessonReminderTemplatePayload(input: {
  fullName: string;
  weekNumber: number;
  dayOfWeek: number;
  title: string;
}): LessonReminderTemplatePayload {
  const name = firstNameFromFullName(input.fullName);
  const weekLesson = `Week ${input.weekNumber} Day ${input.dayOfWeek}`;
  const title = input.title;
  const preview = `Hi ${name}, please confirm reading ${weekLesson}: ${title}. Dial *384# to re-read.`;
  return {
    templateName: "gran_lesson_reminder_v1",
    languageCode: "en",
    bodyParameters: [name, title, weekLesson],
    preview,
  };
}

/** SMS when weekly quiz unlocks (TC-06 / WA-08). */
export function buildQuizUnlockSms(input: {
  fullName: string;
  weekNumber: number;
  courseTitle: string;
}): string {
  const name = firstNameFromFullName(input.fullName);
  return `${name}, Week ${input.weekNumber} quiz unlocked for ${input.courseTitle}. 5 questions, pass 4/5. Dial *384# or reply QUIZ.`;
}

/** gran_quiz_unlock_v1: {{1}} name, {{2}} week, {{3}} course. */
export function buildQuizUnlockTemplatePayload(input: {
  fullName: string;
  weekNumber: number;
  courseTitle: string;
}): QuizUnlockTemplatePayload {
  const name = firstNameFromFullName(input.fullName);
  const week = String(input.weekNumber);
  const course = input.courseTitle;
  const preview = `${name}, Week ${week} quiz unlocked for ${course}. 5 questions, pass 4/5. Dial *384# or tap Take Quiz.`;
  return {
    templateName: "gran_quiz_unlock_v1",
    languageCode: "en",
    bodyParameters: [name, week, course],
    preview,
  };
}

/** SMS quiz pass result (AS-06). */
export function buildQuizResultPassSms(input: {
  fullName: string;
  weekNumber: number;
  score: number;
  nextWeek: number;
}): string {
  const name = firstNameFromFullName(input.fullName);
  const scoreLabel = `${input.score}/5`;
  return `${name} passed Week ${input.weekNumber}: ${scoreLabel}. Week ${input.nextWeek} unlocks Monday. Dial *384#.`;
}

/** gran_quiz_result_pass_v1: {{1}} name, {{2}} week, {{3}} score, {{4}} next week. */
export function buildQuizResultPassTemplatePayload(input: {
  fullName: string;
  weekNumber: number;
  score: number;
  nextWeek: number;
}): QuizResultPassTemplatePayload {
  const name = firstNameFromFullName(input.fullName);
  const week = String(input.weekNumber);
  const scoreLabel = `${input.score}/5`;
  const nextWeek = String(input.nextWeek);
  const preview = `${name} passed Week ${week}: ${scoreLabel}. Week ${nextWeek} unlocks Monday.`;
  return {
    templateName: "gran_quiz_result_pass_v1",
    languageCode: "en",
    bodyParameters: [name, week, scoreLabel, nextWeek],
    preview,
  };
}

/** SMS quiz fail result (AS-07). */
export function buildQuizResultFailSms(input: {
  fullName: string;
  weekNumber: number;
  score: number;
  attemptsRemaining: number;
}): string {
  const name = firstNameFromFullName(input.fullName);
  const scoreLabel = `${input.score}/5`;
  const retakes =
    input.attemptsRemaining > 0
      ? `${input.attemptsRemaining} retake left`
      : "No retakes left — week blocked";
  return `${name}, Week ${input.weekNumber} score ${scoreLabel}. ${retakes}. Dial *384# to retry.`;
}

/** gran_quiz_result_fail_v1: {{1}} name, {{2}} week, {{3}} score, {{4}} retakes. */
export function buildQuizResultFailTemplatePayload(input: {
  fullName: string;
  weekNumber: number;
  score: number;
  attemptsRemaining: number;
}): QuizResultFailTemplatePayload {
  const name = firstNameFromFullName(input.fullName);
  const week = String(input.weekNumber);
  const scoreLabel = `${input.score}/5`;
  const retakes =
    input.attemptsRemaining > 0 ? `${input.attemptsRemaining} retake left` : "No retakes left";
  const preview = `${name}, Week ${week} score ${scoreLabel}. ${retakes}. Dial *384# to retry.`;
  return {
    templateName: "gran_quiz_result_fail_v1",
    languageCode: "en",
    bodyParameters: [name, week, scoreLabel, retakes],
    preview,
  };
}

/** SMS 3-day quiz reminder (S5-09 / gran_quiz_reminder_v1). */
export function buildQuizReminderSms(input: { fullName: string; weekNumber: number }): string {
  const name = firstNameFromFullName(input.fullName);
  return `Hi ${name}, Week ${input.weekNumber} quiz waiting. Dial *384# → Take Quiz.`;
}

/** gran_quiz_reminder_v1: {{1}} name, {{2}} week. */
export function buildQuizReminderTemplatePayload(input: {
  fullName: string;
  weekNumber: number;
}): QuizReminderTemplatePayload {
  const name = firstNameFromFullName(input.fullName);
  const week = String(input.weekNumber);
  const preview = `Hi ${name}, Week ${week} quiz waiting. Dial *384# → Take Quiz.`;
  return {
    templateName: "gran_quiz_reminder_v1",
    languageCode: "en",
    bodyParameters: [name, week],
    preview,
  };
}

/** SMS when certificate issued (AS-09 / gran_certificate_delivery_v1). */
export function buildCertificateDeliverySms(input: {
  fullName: string;
  courseTitle: string;
  certificateCode: string;
  pdfUrl: string;
}): string {
  const name = firstNameFromFullName(input.fullName);
  return `Congratulations ${name}! Certified: ${input.courseTitle}. Code: ${input.certificateCode}. Dial *384# → My Certificates. ${input.pdfUrl}`;
}

/** gran_certificate_delivery_v1: {{1}} name, {{2}} course, {{3}} code, {{4}} PDF URL. */
export function buildCertificateDeliveryTemplatePayload(input: {
  fullName: string;
  courseTitle: string;
  certificateCode: string;
  pdfUrl: string;
}): CertificateDeliveryTemplatePayload {
  const name = firstNameFromFullName(input.fullName);
  const preview = `Congratulations ${name}! Certified: ${input.courseTitle}. Code: ${input.certificateCode}.`;
  return {
    templateName: "gran_certificate_delivery_v1",
    languageCode: "en",
    bodyParameters: [name, input.courseTitle, input.certificateCode, input.pdfUrl],
    preview,
  };
}

/** gran_reengagement_v1: {{1}} name, {{2}} course, {{3}} week, {{4}} lessons remaining. */
export function buildReengagementTemplatePayload(input: {
  fullName: string;
  courseName: string;
  weekNumber: number;
  lessonsRemaining: number;
}): ReengagementTemplatePayload {
  const name = firstNameFromFullName(input.fullName);
  const week = String(input.weekNumber);
  const remaining = String(Math.max(0, input.lessonsRemaining));
  const preview = `We miss you ${name}! Continue ${input.courseName} — Week ${week}, ${remaining} lessons to go. Dial *384#.`;
  return {
    templateName: "gran_reengagement_v1",
    languageCode: "en",
    bodyParameters: [name, input.courseName, week, remaining],
    preview,
  };
}

/** SMS when not eligible after course attempt (AS-09b). */
export function buildCertificateRemedialSms(input: { fullName: string }): string {
  const name = firstNameFromFullName(input.fullName);
  return `Thank you ${name} for completing GRAN Avocado Training. Review lessons and retake quizzes to qualify for certification. Dial *384#.`;
}
