/**
 * 14-day inactivity re-engagement (S9-03 / FR-08).
 */
export const REENGAGEMENT_INACTIVE_DAYS = 14 as const;
export const REENGAGEMENT_TEMPLATE_ID = "gran_reengagement_v1" as const;

export function reengagementCutoff(now: Date, days: number = REENGAGEMENT_INACTIVE_DAYS): Date {
  const cutoff = new Date(now.getTime());
  cutoff.setUTCDate(cutoff.getUTCDate() - days);
  return cutoff;
}

/** Episode key = calendar day of last activity (UTC) — one send per inactivity episode. */
export function reengagementEpisodeKey(lastActivityAt: Date): string {
  return lastActivityAt.toISOString().slice(0, 10);
}

export function reengagementIdempotencyKey(
  userId: string,
  enrolmentId: string,
  episodeKey: string,
  channel: "sms" | "whatsapp" | "sms-fallback"
): string {
  return `reengagement:${userId}:${enrolmentId}:${episodeKey}:${channel}`;
}

export function buildReengagementMessage(input: {
  fullName: string;
  courseName: string;
  weekNumber: number;
  lessonsRemaining: number;
}): string {
  const name = input.fullName.trim().split(/\s+/)[0] || "Learner";
  const remaining = Math.max(0, input.lessonsRemaining);
  return `We miss you ${name}! Continue ${input.courseName} — Week ${input.weekNumber}, ${remaining} lessons to go. Dial *384#.`;
}
