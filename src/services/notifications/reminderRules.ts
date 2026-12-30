export type TaskReminderPhase = 'future' | 'due' | 'overdue';

export function classifyTaskReminderPhase(
  dueAtMs: number,
  nowMs: number,
  graceMs = 60_000
): TaskReminderPhase {
  if (dueAtMs > nowMs) return 'future';
  return nowMs - dueAtMs <= graceMs ? 'due' : 'overdue';
}
