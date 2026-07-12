/**
 * S4-09 / S4-10 hooks — cancel or skip 3-day unconfirmed reminders after confirm-read.
 * The reminder job (S4-10) must also skip rows where `read_confirmed_at` is set.
 */

export type ReadConfirmedEvent = {
  userId: string;
  lessonLogId: string;
};

/**
 * Placeholder for cancelling a scheduled reminder when the learner confirms read.
 * S4-10 wires a real JobQueue cancel / marker; until then this is a documented no-op.
 */
export async function cancelPendingLessonReminder(
  event: ReadConfirmedEvent
): Promise<{ cancelled: false; lessonLogId: string }> {
  // S4-10 will cancel a scheduled reminder job keyed by lessonLogId.
  return { cancelled: false, lessonLogId: event.lessonLogId };
}
