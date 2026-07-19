/**
 * Unit economics aggregates (S9-06 / EA-021).
 * Pure helpers are unit-tested; DB aggregation lives in the admin route.
 */

export type ChannelCostRatesKes = {
  whatsapp: number;
  sms: number;
  ussdSession: number;
};

/** Defaults from channel-ops midpoint + conservative SMS/WA placeholders (KES). */
export const DEFAULT_CHANNEL_COST_RATES_KES: ChannelCostRatesKes = {
  whatsapp: 0.35,
  sms: 0.8,
  ussdSession: 1.25,
};

export type UnitEconomicsCounts = {
  messagesByChannel: { whatsapp: number; sms: number; ussd: number };
  smsFallbackCount: number;
  /** Primary SMS sends that are not fallbacks */
  smsPrimaryCount: number;
  reminderLessonCount: number;
  reminderQuizCount: number;
  reminderReengagementCount: number;
  ussdSessions: number;
  activeLearners: number;
  certifiedFarmers: number;
};

export type UnitEconomicsComputed = {
  messagesTotal: number;
  messagesPerActiveLearner: number | null;
  smsFallbackShare: number | null;
  reminderVolume: number;
  estimatedCostKes: number;
  costPerActiveLearnerKes: number | null;
  costPerCertifiedFarmerKes: number | null;
};

export function parseChannelCostRates(env: {
  COST_WA_KES?: string;
  COST_SMS_KES?: string;
  COST_USSD_SESSION_KES?: string;
}): ChannelCostRatesKes {
  const num = (raw: string | undefined, fallback: number): number => {
    if (raw == null || raw.trim() === "") return fallback;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };
  return {
    whatsapp: num(env.COST_WA_KES, DEFAULT_CHANNEL_COST_RATES_KES.whatsapp),
    sms: num(env.COST_SMS_KES, DEFAULT_CHANNEL_COST_RATES_KES.sms),
    ussdSession: num(env.COST_USSD_SESSION_KES, DEFAULT_CHANNEL_COST_RATES_KES.ussdSession),
  };
}

export function isSmsFallbackKey(idempotencyKey: string | null | undefined): boolean {
  if (!idempotencyKey) return false;
  return idempotencyKey.includes(":sms-fallback") || idempotencyKey.endsWith("sms-fallback");
}

export function computeUnitEconomics(
  counts: UnitEconomicsCounts,
  rates: ChannelCostRatesKes
): UnitEconomicsComputed {
  const messagesTotal =
    counts.messagesByChannel.whatsapp +
    counts.messagesByChannel.sms +
    counts.messagesByChannel.ussd;

  const waPlusFallback = counts.messagesByChannel.whatsapp + counts.smsFallbackCount;
  const smsFallbackShare = waPlusFallback > 0 ? counts.smsFallbackCount / waPlusFallback : null;

  const reminderVolume =
    counts.reminderLessonCount + counts.reminderQuizCount + counts.reminderReengagementCount;

  const estimatedCostKes =
    counts.messagesByChannel.whatsapp * rates.whatsapp +
    counts.messagesByChannel.sms * rates.sms +
    counts.ussdSessions * rates.ussdSession;

  const messagesPerActiveLearner =
    counts.activeLearners > 0 ? messagesTotal / counts.activeLearners : null;
  const costPerActiveLearnerKes =
    counts.activeLearners > 0 ? estimatedCostKes / counts.activeLearners : null;
  const costPerCertifiedFarmerKes =
    counts.certifiedFarmers > 0 ? estimatedCostKes / counts.certifiedFarmers : null;

  return {
    messagesTotal,
    messagesPerActiveLearner,
    smsFallbackShare,
    reminderVolume,
    estimatedCostKes,
    costPerActiveLearnerKes,
    costPerCertifiedFarmerKes,
  };
}
