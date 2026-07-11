import { truncateUssdPrompt } from "../registration/prompts.js";

export const ENROLMENT_SUCCESS_MESSAGE = "Enrolled! Dial *384# to open your learning menu.";

export const ALREADY_ENROLLED_MESSAGE =
  "You already have an active course. Dial *384# to continue.";

export const NO_COURSES_MESSAGE = "No courses available yet. Dial again later.";

export function enrolmentSuccessMessage(courseTitle: string): string {
  return truncateUssdPrompt(`Enrolled in ${courseTitle}!\nDial *384# for lessons.`);
}
