/**
 * Field-agent cohort scoping (S10-04).
 */

import type { PrismaClient } from "@prisma/client";
import {
  ForbiddenError,
  isAdminRole,
  isFieldAgentRole,
  type UserRole,
} from "@godai/platform-kernel";

/** Active learner IDs assigned to a field agent. Empty = no cohort. */
export async function listAssignedLearnerIds(
  prisma: PrismaClient,
  agentId: string
): Promise<string[]> {
  const rows = await prisma.agentLearner.findMany({
    where: { agentId, active: true },
    select: { learnerId: true },
  });
  return rows.map((r) => r.learnerId);
}

/**
 * Returns learner ID allowlist for the caller.
 * - admin → null (unscoped / all learners)
 * - field_agent → assigned IDs (may be empty)
 */
export async function resolveCohortLearnerIds(
  prisma: PrismaClient,
  auth: { sub: string; role?: UserRole } | undefined
): Promise<string[] | null> {
  if (!auth) {
    throw new ForbiddenError("Access token required");
  }
  if (isAdminRole(auth.role)) {
    return null;
  }
  if (!isFieldAgentRole(auth.role)) {
    throw new ForbiddenError("Console role required");
  }
  return listAssignedLearnerIds(prisma, auth.sub);
}

/** Ensure field agent may touch this learner; admins always pass. */
export async function assertLearnerInCohort(
  prisma: PrismaClient,
  auth: { sub: string; role?: UserRole } | undefined,
  learnerId: string
): Promise<void> {
  const cohort = await resolveCohortLearnerIds(prisma, auth);
  if (cohort === null) return;
  if (!cohort.includes(learnerId)) {
    throw new ForbiddenError("Learner is not in your cohort");
  }
}
