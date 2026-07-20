import type { PrismaClient } from "@prisma/client";
import { CONSENT_POLICY_VERSION, ConflictError, NotFoundError } from "@godai/platform-kernel";
import type { TutorBetaConfig } from "./gran-tutor-service.js";

/**
 * Opt a learner into GRAN Tutor closed beta (ConsentLog tutor_beta).
 * Enforces ≤ maxUsers concurrent consents (S10-06).
 */
export async function grantTutorBetaConsent(input: {
  prisma: PrismaClient;
  userId: string;
  channel: "web" | "field_agent" | "ussd";
  config: TutorBetaConfig;
}): Promise<{ consentId: string; alreadyGranted: boolean }> {
  const user = await input.prisma.user.findUnique({
    where: { id: input.userId },
    select: { id: true, userType: true, msisdn: true },
  });
  if (!user || user.userType === "admin" || user.userType === "field_agent") {
    throw new NotFoundError("User not found");
  }

  if (
    input.config.allowlistMsisdns.length > 0 &&
    !input.config.allowlistMsisdns.includes(user.msisdn)
  ) {
    throw new ConflictError("Learner MSISDN is not on TUTOR_BETA_MSISDNS allowlist");
  }

  const existing = await input.prisma.consentLog.findFirst({
    where: { userId: input.userId, consentType: "tutor_beta" },
    select: { id: true },
  });
  if (existing) {
    return { consentId: existing.id, alreadyGranted: true };
  }

  const distinctUsers = await input.prisma.consentLog.findMany({
    where: { consentType: "tutor_beta" },
    distinct: ["userId"],
    select: { userId: true },
  });
  if (distinctUsers.length >= input.config.maxUsers) {
    throw new ConflictError(`Tutor beta is full (max ${input.config.maxUsers} users)`);
  }

  const created = await input.prisma.consentLog.create({
    data: {
      userId: input.userId,
      consentType: "tutor_beta",
      policyVersion: CONSENT_POLICY_VERSION,
      channel: input.channel,
    },
    select: { id: true },
  });

  return { consentId: created.id, alreadyGranted: false };
}
