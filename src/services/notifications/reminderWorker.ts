import { and, db, eq, lte, neq, type ColumnRef, type Filter, type TableRef } from '../../db/index.ts';
import { tasks, workspaces } from '../../db/schema.ts';
import { recordNotification } from '../db/crmRepository.ts';
import { classifyTaskReminderPhase } from './reminderRules.ts';

const DEFAULT_TIMEZONE = 'Africa/Luanda';
const PAGE_SIZE = 500;
const REMINDER_INTERVAL_MS = 60_000;
const DUE_GRACE_MS = 60_000;

function partsAt(date: Date, timeZone: string): Record<string, string> {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
}

function validTimezone(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value }).format(new Date());
    return value;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

function localDateTimeToUtc(dateValue: string, timeValue: string, timeZone: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue) || !/^\d{2}:\d{2}$/.test(timeValue)) return null;
  const [year, month, day] = dateValue.split('-').map(Number);
  const [hour, minute] = timeValue.split(':').map(Number);
  if (!year || !month || !day || hour === undefined || minute === undefined || hour > 23 || minute > 59) return null;

  const wanted = Date.UTC(year, month - 1, day, hour, minute);
  let candidate = wanted;
  for (let iteration = 0; iteration < 3; iteration += 1) {
    const local = partsAt(new Date(candidate), timeZone);
    const represented = Date.UTC(
      Number(local.year), Number(local.month) - 1, Number(local.day),
      Number(local.hour), Number(local.minute), Number(local.second),
    );
    candidate += wanted - represented;
  }
  return new Date(candidate);
}

function localToday(date: Date, timeZone: string): string {
  const local = partsAt(date, timeZone);
  return `${local.year}-${local.month}-${local.day}`;
}

async function selectDueWorkspaceRows<T>(
  table: TableRef,
  workspaceId: string,
  dateColumn: ColumnRef,
  dueThrough: string,
  additionalFilters: Filter[] = [],
): Promise<T[]> {
  const all: T[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await db.select().from(table)
      .where(and(eq(table.workspaceId, workspaceId), lte(dateColumn, dueThrough), ...additionalFilters))
      .limit(PAGE_SIZE).offset(offset) as T[];
    all.push(...page);
    if (page.length < PAGE_SIZE) return all;
  }
}

async function processWorkspaceReminders(workspace: { id: string; timezone?: string | null }, now: Date): Promise<void> {
  const timeZone = validTimezone(workspace.timezone);
  const today = localToday(now, timeZone);
  const taskRows = await selectDueWorkspaceRows<Record<string, any>>(tasks, workspace.id, tasks.dueDate, today, [
    neq(tasks.status, 'concluida'), neq(tasks.status, 'cancelada'),
  ]);

  for (const task of taskRows) {
    if (!['pendente', 'em_andamento', 'atrasada'].includes(task.status)) continue;
    const dueAt = localDateTimeToUtc(String(task.dueDate ?? ''), String(task.dueTime || '09:00'), timeZone);
    if (!dueAt) continue;
    const reminderPhase = classifyTaskReminderPhase(dueAt.getTime(), now.getTime(), DUE_GRACE_MS);
    if (reminderPhase === 'future') continue;

    const taskOwner = task.ownerMemberId ? [String(task.ownerMemberId)] : undefined;
    if (reminderPhase === 'due') {
      await recordNotification({
        workspaceId: workspace.id,
        title: `Tarefa no prazo: ${task.title}`,
        message: `A tarefa agendada para ${String(task.dueTime || '09:00')} precisa de atenção.`,
        category: 'tarefa',
        linkModule: 'tasks',
        linkRecordId: task.id,
        recipientMemberIds: taskOwner,
        dedupeKey: `task-due:${task.id}:${task.dueDate}:${task.dueTime || '09:00'}`,
      });
      continue;
    }

    // When the worker was offline past the grace period, send only the overdue
    // event. Replaying a due event here creates contradictory reminders at once.
    if (task.status !== 'atrasada') {
      await db.update(tasks).set({ status: 'atrasada', updatedAt: now })
        .where(and(eq(tasks.id, task.id), eq(tasks.workspaceId, workspace.id)));
    }
    await recordNotification({
      workspaceId: workspace.id,
      title: `Tarefa vencida: ${task.title}`,
      message: `O prazo de ${task.dueDate} às ${String(task.dueTime || '09:00')} já passou.`,
      category: 'tarefa',
      linkModule: 'tasks',
      linkRecordId: task.id,
      recipientMemberIds: taskOwner,
      dedupeKey: `task-overdue:${task.id}:${task.dueDate}:${task.dueTime || '09:00'}`,
    });
  }
}

let workerStarted = false;
let workerRunning = false;

export function startNotificationWorker(): void {
  if (workerStarted || !(process.env['SUPABASE_URL'] || process.env['VITE_SUPABASE_URL']) || !process.env['SUPABASE_SERVICE_ROLE_KEY']) return;
  workerStarted = true;

  const run = async () => {
    if (workerRunning) return;
    workerRunning = true;
    try {
      const workspacesRows = await db.select().from(workspaces).limit(1000) as Array<{ id: string; timezone?: string | null }>;
      for (const workspace of workspacesRows) {
        try {
          await processWorkspaceReminders(workspace, new Date());
        } catch (error) {
          console.error('[notifications] Reminder processing failed for a workspace.', { workspaceId: workspace.id, error });
        }
      }
      const { dispatchPendingPushDeliveries } = await import('./pushDelivery.ts');
      await dispatchPendingPushDeliveries();
    } catch (error) {
      console.error('[notifications] Reminder worker failed.', error);
    } finally {
      workerRunning = false;
      setTimeout(() => void run(), REMINDER_INTERVAL_MS).unref?.();
    }
  };

  setTimeout(() => void run(), 2_000).unref?.();
}
