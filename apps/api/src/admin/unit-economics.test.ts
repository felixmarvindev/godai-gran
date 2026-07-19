import { describe, expect, it } from "vitest";
import {
  computeUnitEconomics,
  DEFAULT_CHANNEL_COST_RATES_KES,
  isSmsFallbackKey,
  parseChannelCostRates,
} from "./unit-economics.js";

describe("unit economics helpers (S9-06)", () => {
  it("detects sms-fallback idempotency keys", () => {
    expect(isSmsFallbackKey("lesson:u1:l1:sms-fallback")).toBe(true);
    expect(isSmsFallbackKey("quiz-blocked:u:c:1:sms-fallback")).toBe(true);
    expect(isSmsFallbackKey("lesson:u1:l1:sms")).toBe(false);
    expect(isSmsFallbackKey(null)).toBe(false);
  });

  it("parses env rates with defaults", () => {
    expect(parseChannelCostRates({})).toEqual(DEFAULT_CHANNEL_COST_RATES_KES);
    expect(parseChannelCostRates({ COST_SMS_KES: "1.5" }).sms).toBe(1.5);
  });

  it("computes cost per active and certified learner", () => {
    const computed = computeUnitEconomics(
      {
        messagesByChannel: { whatsapp: 100, sms: 20, ussd: 0 },
        smsFallbackCount: 10,
        smsPrimaryCount: 10,
        reminderLessonCount: 5,
        reminderQuizCount: 2,
        reminderReengagementCount: 1,
        ussdSessions: 40,
        activeLearners: 10,
        certifiedFarmers: 2,
      },
      { whatsapp: 0.35, sms: 0.8, ussdSession: 1.25 }
    );

    expect(computed.messagesTotal).toBe(120);
    expect(computed.messagesPerActiveLearner).toBe(12);
    expect(computed.smsFallbackShare).toBeCloseTo(10 / 110);
    expect(computed.reminderVolume).toBe(8);
    // 100*0.35 + 20*0.8 + 40*1.25 = 35 + 16 + 50 = 101
    expect(computed.estimatedCostKes).toBe(101);
    expect(computed.costPerActiveLearnerKes).toBe(10.1);
    expect(computed.costPerCertifiedFarmerKes).toBe(50.5);
  });
});
