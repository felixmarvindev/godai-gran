export const USSD_MAX_PROMPT_CHARS = 182;

export const SCREEN1_PROMPT = `Welcome to Godai.
Free agri training via phone.
Terms: godai.africa/terms
1. Accept & continue
2. Decline`;

export const SCREEN2_PROMPT = "Enter your full name:";

export const SCREEN3_PROMPT = "Enter National ID (7-8 digits):";

export const SCREEN4_COUNTY_PROMPT = "Enter county no. (1-47) or name:";

export const SCREEN5_SUBCOUNTY_PROMPT = "Enter sub-county name:";

export const DECLINE_MESSAGE = "Registration cancelled. Dial *384# to start again.";

export const INVALID_CHOICE_PREFIX = "Invalid choice.";

export function truncateUssdPrompt(text: string, max = USSD_MAX_PROMPT_CHARS): string {
  if (text.length <= max) {
    return text;
  }
  return text.slice(0, max);
}

export function withInvalidPrefix(prompt: string): string {
  return truncateUssdPrompt(`${INVALID_CHOICE_PREFIX}\n${prompt}`);
}
