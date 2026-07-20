import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().optional(),
  JWT_SECRET: z.string().min(16),
  /**
   * Secret for National ID AES-256-GCM + HMAC (S8-04).
   * Required in production; local/test falls back to a well-known dev key.
   */
  NATIONAL_ID_KEY: z.string().min(16).optional(),
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  /**
   * Active WhatsApp provider: wasender (default) | meta.
   * Wasender is Phase 1 session-linked free-form; Meta uses approved templates.
   */
  WHATSAPP_PROVIDER: z.enum(["wasender", "meta"]).default("wasender"),
  /** WasenderAPI session API key — required for live Wasender send. */
  WASENDER_API_KEY: z.string().optional(),
  /** Wasender webhook signature secret — required for POST /webhooks/whatsapp/wasender. */
  WASENDER_WEBHOOK_SECRET: z.string().optional(),
  /** Optional Wasender API base URL override. */
  WASENDER_BASE_URL: z.string().optional(),
  /** Meta webhook hub.verify_token (S3-11). Defaults for local/test. */
  META_VERIFY_TOKEN: z.string().default("dev-meta-verify-token"),
  /** Optional; when set, POST verifies X-Hub-Signature-256. */
  META_APP_SECRET: z.string().optional(),
  /** Meta Cloud API permanent token — when unset and provider=meta, WA outbox uses dev log. */
  META_WHATSAPP_TOKEN: z.string().optional(),
  /** WhatsApp Business phone number ID for Graph API sends. */
  META_PHONE_NUMBER_ID: z.string().optional(),
  META_GRAPH_API_VERSION: z.string().default("v21.0"),
  /** VasPro transactional SMS API key — when unset, SMS is logged/skipped. */
  VASPRO_API_KEY: z.string().optional(),
  VASPRO_API_URL: z.string().default("https://api.vaspro.co.ke"),
  VASPRO_SENDER_ID: z.string().default("GRAN"),
  VASPRO_CALLBACK_URL: z.string().optional(),
  DEFAULT_SMS_PROVIDER: z.string().default("vaspro"),
  /**
   * Comma-separated MSISDNs allowed for live SMS.
   * In development/test: empty = never call provider (prevents spam).
   * In production: empty = allow all; if set, only listed numbers.
   */
  SMS_ALLOWLIST: z.string().optional(),
  /** Enable Mon–Fri lesson cron (default off — set true on staging/prod). */
  LESSON_CRON_ENABLED: z.string().optional(),
  /** node-cron expression; default `0 8 * * 1-5` (08:00 Mon–Fri). */
  LESSON_CRON: z.string().optional(),
  /** IANA TZ for lesson cron; default Africa/Nairobi. */
  LESSON_TZ: z.string().optional(),
  /** memory | redis — default redis when REDIS_URL set. */
  QUEUE_BACKEND: z.enum(["memory", "redis"]).optional(),
  /** Required for POST /v1/admin/lessons/dispatch when NODE_ENV=production. */
  LESSON_DISPATCH_KEY: z.string().optional(),
  /**
   * Content studio LLM (S8-12). When unset, expand uses deterministic 160–300 word drafts.
   * OpenAI-compatible (OpenRouter default).
   */
  LLM_API_KEY: z.string().optional(),
  LLM_BASE_URL: z.string().optional(),
  LLM_MODEL: z.string().optional(),
  LLM_PROVIDER: z.string().optional(),
  /** Nightly engagement risk scoring (S9-02). */
  RISK_CRON_ENABLED: z.string().optional(),
  RISK_CRON: z.string().optional(),
  RISK_TZ: z.string().optional(),
  RISK_CONFIRMATION_LAG_MEDIUM_DAYS: z.string().optional(),
  RISK_CONFIRMATION_LAG_HIGH_DAYS: z.string().optional(),
  RISK_INACTIVE_MEDIUM_DAYS: z.string().optional(),
  RISK_INACTIVE_HIGH_DAYS: z.string().optional(),
  RISK_INACTIVE_CRITICAL_DAYS: z.string().optional(),
  RISK_QUIZ_FAIL_MEDIUM: z.string().optional(),
  RISK_QUIZ_FAIL_HIGH: z.string().optional(),
  RISK_PAUSE_MEDIUM: z.string().optional(),
  RISK_SCORE_MEDIUM_MIN: z.string().optional(),
  RISK_SCORE_HIGH_MIN: z.string().optional(),
  /** Unit economics channel rates in KES (S9-06 / EA-021). */
  COST_WA_KES: z.string().optional(),
  COST_SMS_KES: z.string().optional(),
  COST_USSD_SESSION_KES: z.string().optional(),
  /** HMAC secret for certificate QR signatures (S9-07 / OQ-23). */
  CERT_VERIFY_SECRET: z.string().min(16).optional(),
  /** Public origin for verify links embedded in QR (e.g. http://localhost:3001). */
  CERT_VERIFY_PUBLIC_BASE: z.string().optional(),
  /** Certificate PDF storage: local (default) | s3 (S9-08). */
  CERT_STORAGE: z.string().optional(),
  CERT_STORAGE_DIR: z.string().optional(),
  CERT_PUBLIC_BASE_URL: z.string().optional(),
  CERT_S3_BUCKET: z.string().optional(),
  CERT_S3_ENDPOINT: z.string().optional(),
  CERT_S3_PREFIX: z.string().optional(),
  CERT_S3_FORCE_PATH_STYLE: z.string().optional(),
  AWS_REGION: z.string().optional(),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  /** Inbound WA media storage: local (default) | s3 (S10-02). */
  MEDIA_STORAGE: z.string().optional(),
  MEDIA_STORAGE_DIR: z.string().optional(),
  MEDIA_PUBLIC_BASE_URL: z.string().optional(),
  MEDIA_S3_BUCKET: z.string().optional(),
  MEDIA_S3_ENDPOINT: z.string().optional(),
  MEDIA_S3_PREFIX: z.string().optional(),
  MEDIA_S3_FORCE_PATH_STYLE: z.string().optional(),
  /** Max inbound media bytes (default 16 MiB). */
  MEDIA_MAX_BYTES: z.string().optional(),
  /**
   * GRAN Tutor closed beta kill switch (S10-06).
   * Off unless `1` / `true`. Requires LLM_API_KEY for answers.
   */
  TUTOR_BETA_ENABLED: z.string().optional(),
  /**
   * Optional comma-separated MSISDNs allowed for Tutor (≤10).
   * When set, only listed numbers get Tutor answers even with consent.
   */
  TUTOR_BETA_MSISDNS: z.string().optional(),
  /** Max concurrent tutor_beta consents (default 10). */
  TUTOR_BETA_MAX_USERS: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${parsed.error.message}`);
  }
  return parsed.data;
}
