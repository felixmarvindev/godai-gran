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

export const SCREEN6_WARD_PROMPT = "Enter ward name:";

export const SCREEN7_USER_TYPE_PROMPT = `Select user type:
1. Smallholder Farmer
2. Commercial Farmer
3. Agri-Youth
4. Agri-Business Owner
5. Field Agent`;

export const SCREEN8_CHANNEL_PROMPT = `Receive lessons on WhatsApp?
1. Yes (WhatsApp)
2. No (SMS only)`;

export const SCREEN9_OTP_PROMPT = "Enter 4-digit OTP sent to your phone:";

export const SCREEN10_SUCCESS_MESSAGE = `Registration complete!
Dial *384# to enrol in courses.`;

export const DUPLICATE_MSISDN_MESSAGE =
  "This number is already registered. Dial *384# to continue.";

export const USER_TYPE_BY_OPTION: Record<string, string> = {
  "1": "smallholder",
  "2": "commercial",
  "3": "agri_youth",
  "4": "admin",
  "5": "field_agent",
};

export const REGISTRATION_CHANNEL_USSD = "ussd";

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
