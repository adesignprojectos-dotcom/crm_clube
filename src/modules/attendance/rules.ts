import type { AttendanceRecord } from '../../types/crm';

export type AttendanceAction = 'iniciar' | 'almoco' | 'regresso' | 'saida';

export function workedMilliseconds(record: AttendanceRecord, now = Date.now()): number {
  const end = record.endedAt ? new Date(record.endedAt).getTime() : now;
  let duration = Math.max(0, end - new Date(record.startedAt).getTime());
  if (record.lunchStartedAt) {
    const lunchStart = new Date(record.lunchStartedAt).getTime();
    const lunchEnd = record.lunchEndedAt ? new Date(record.lunchEndedAt).getTime() : end;
    duration -= Math.max(0, Math.min(end, lunchEnd) - lunchStart);
  }
  return Math.max(0, duration);
}

export function nextAttendanceAction(record?: AttendanceRecord): AttendanceAction | null {
  if (!record) return 'iniciar';
  if (record.endedAt) return null;
  if (record.lunchStartedAt && !record.lunchEndedAt) return 'regresso';
  if (record.lunchEndedAt) return 'saida';
  if (record.lunchStartedAt) return 'saida';
  return 'almoco';
}
