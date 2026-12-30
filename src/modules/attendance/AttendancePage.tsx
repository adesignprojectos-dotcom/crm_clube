import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Clock3, Coffee, Download, LogIn, LogOut, RotateCcw } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { EmptyState, FieldLabel, PageHeader, PrimaryButton, SecondaryButton, inputClassName } from '../../components/ui/Primitives';
import { exportRowsToExcel, formatDatePT } from '../../lib/formatters';
import { useIsDesktop } from '../../hooks/useIsMobile';
import type { AttendanceRecord } from '../../types/crm';
import { nextAttendanceAction, workedMilliseconds } from './rules';

function todayInTimezone(timezone = 'Africa/Luanda'): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const part = (name: string) => parts.find((item) => item.type === name)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function useClock(): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function formatTime(value?: string | null): string {
  return value ? new Date(value).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : '—';
}

function formatDuration(ms: number): string {
  const totalMinutes = Math.floor(ms / 60_000);
  return `${Math.floor(totalMinutes / 60)}h ${String(totalMinutes % 60).padStart(2, '0')}m`;
}

type AttendancePeriod = 'hoje' | 'semana' | 'mes' | 'personalizado';

const ATTENDANCE_PERIODS: ReadonlyArray<{ id: AttendancePeriod; label: string }> = [
  { id: 'hoje', label: 'Hoje' },
  { id: 'semana', label: 'Últimos 7 dias' },
  { id: 'mes', label: 'Mês atual' },
  { id: 'personalizado', label: 'Personalizado' },
];

function shiftISODate(dateISO: string, days: number): string {
  const d = new Date(`${dateISO}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function periodRange(period: AttendancePeriod, today: string, fromDate: string, toDate: string): { from: string; to: string } {
  if (period === 'personalizado') {
    return { from: fromDate || today, to: toDate || fromDate || today };
  }
  switch (period) {
    case 'hoje': return { from: today, to: today };
    case 'semana': return { from: shiftISODate(today, -6), to: today };
    case 'mes': return { from: `${today.slice(0, 8)}01`, to: today };
  }
}

function actionFor(record?: AttendanceRecord) {
  const key = nextAttendanceAction(record);
  if (!key) return null;
  const meta = {
    iniciar: { label: 'Iniciar jornada', icon: LogIn },
    almoco: { label: 'Iniciar almoço', icon: Coffee },
    regresso: { label: 'Voltar do almoço', icon: RotateCcw },
    saida: { label: 'Terminar jornada', icon: LogOut },
  }[key];
  return { key, ...meta };
}

export function AttendanceClock() {
  const { dataset, recordAttendance, setActiveModule } = useCRM();
  const now = useClock();
  const [open, setOpen] = useState(false);
  const isDesktop = useIsDesktop();
  const wrapRef = useRef<HTMLDivElement | null>(null);

  // Fecho por toque/clique fora — em touch não existe mouseleave.
  useEffect(() => {
    if (!open) return;
    const onOutsidePointer = (event: Event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutsidePointer);
    document.addEventListener('touchstart', onOutsidePointer);
    return () => {
      document.removeEventListener('mousedown', onOutsidePointer);
      document.removeEventListener('touchstart', onOutsidePointer);
    };
  }, [open]);

  if (!dataset) return null;
  const today = todayInTimezone(dataset.workspace.timezone);
  const record = dataset.attendanceRecords.find((item) => item.memberId === dataset.currentMember.id && item.workDate === today);
  const next = actionFor(record);
  const Icon = next?.icon ?? Clock3;
  const active = Boolean(record && !record.endedAt);
  const statusLabel = record ? record.endedAt ? 'Jornada terminada' : record.lunchStartedAt && !record.lunchEndedAt ? 'Intervalo de almoço' : 'Jornada em curso' : 'Ainda não iniciou a jornada';
  const elapsed = record ? formatDuration(workedMilliseconds(record, now)) : null;
  return (
    <div
      ref={wrapRef}
      className="relative"
      onMouseEnter={() => {
        if (isDesktop) setOpen(true);
      }}
      onMouseLeave={() => {
        if (isDesktop) setOpen(false);
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={active ? `Jornada em curso — ${elapsed}` : 'Assiduidade — jornada não iniciada'}
        aria-expanded={open}
        aria-haspopup="menu"
        title={record ? `${statusLabel} · ${elapsed} trabalhadas` : 'Registe a entrada para começar a contar as horas.'}
        className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${active ? 'border-[#BBF7D0] bg-[#ECFDF5] text-[#047857]' : 'border-[#E8EBEF] bg-white text-[#5E6C84] hover:bg-[#F7F8FA]'}`}
      >
        <Clock3 className="h-4 w-4" />
        {active && <span className="tabular-nums">{elapsed}</span>}
      </button>
      {open && (
        <div role="menu" aria-label="Assiduidade" className="absolute right-0 top-full z-40 w-60 pt-1.5">
          <div className="rounded-xl border border-[#E8EBEF] bg-white p-3 shadow-md">
            <div className="flex items-center gap-2">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${active ? 'bg-[#ECFDF5] text-[#047857]' : 'bg-[#F7F8FA] text-[#8A94A6]'}`}><Clock3 className="h-3.5 w-3.5" /></span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#172B4D]">{statusLabel}</p>
                <p className="truncate text-[11px] text-[#6B778C]">{record ? `${elapsed} trabalhadas` : 'Registe a entrada para começar a contar as horas.'}</p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center gap-1.5 border-t border-[#F1F3F6] pt-2.5">
              {next && (
                <PrimaryButton
                  className="flex-1 px-2.5 py-1.5 text-[11px]"
                  onClick={() => { setOpen(false); void recordAttendance(next.key); }}
                >
                  <Icon className="h-3.5 w-3.5" />{next.label}
                </PrimaryButton>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => { setOpen(false); setActiveModule('attendance'); }}
                className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#5E6C84] hover:bg-[#F7F8FA] hover:text-[#172B4D]"
              >
                Assiduidade
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AttendancePage() {
  const { dataset, recordAttendance, can, notify } = useCRM();
  const now = useClock();
  const today = todayInTimezone(dataset?.workspace.timezone);
  const todayRecord = dataset?.attendanceRecords.find((item) => item.memberId === dataset.currentMember.id && item.workDate === today);
  const next = actionFor(todayRecord);
  const team = Boolean(dataset && (can('team.view_results') || dataset.currentMember.role === 'administrador'));
  const [period, setPeriod] = useState<AttendancePeriod>('mes');
  const [customFrom, setCustomFrom] = useState(() => shiftISODate(todayInTimezone(), -30));
  const [customTo, setCustomTo] = useState(() => todayInTimezone());
  const [memberFilter, setMemberFilter] = useState('');
  const range = periodRange(period, today, customFrom, customTo);
  const records = useMemo(() => (dataset?.attendanceRecords ?? [])
    .filter((record) => team || record.memberId === dataset?.currentMember.id)
    .filter((record) => record.workDate >= range.from && record.workDate <= range.to)
    .filter((record) => !memberFilter || record.memberId === memberFilter)
    .sort((a, b) => b.workDate.localeCompare(a.workDate) || b.startedAt.localeCompare(a.startedAt)), [dataset?.attendanceRecords, team, dataset?.currentMember.id, range.from, range.to, memberFilter]);
  if (!dataset) return null;
  const memberShifts = dataset.workspace.strategyConfig.shifts ?? [];
  const myShift = memberShifts.find((shift) => shift.id === dataset.currentMember.shiftId);
  const schedule = myShift ?? dataset.workspace.strategyConfig.attendanceSchedule ?? { startTime: '08:00', lunchStartTime: '12:00', lunchEndTime: '13:00', endTime: '17:00', workDays: [1, 2, 3, 4, 5] };
  const scheduleLabel = myShift ? `Turno: ${myShift.name}` : 'Horário previsto';
  const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  const memberName = (record: AttendanceRecord) => dataset.members.find((member) => member.id === record.memberId)?.fullName ?? 'Colaborador';

  const exportAttendanceExcel = () => {
    if (!records.length) { notify('info', 'Não há registos de assiduidade no período seleccionado.'); return; }
    const rows = records.map((record) => ({
      Colaborador: memberName(record),
      Data: formatDatePT(record.workDate),
      'Dia da semana': weekdays[new Date(`${record.workDate}T12:00:00`).getDay()],
      Entrada: formatTime(record.startedAt),
      'Início do almoço': formatTime(record.lunchStartedAt),
      'Regresso do almoço': formatTime(record.lunchEndedAt),
      Saída: formatTime(record.endedAt),
      'Horas líquidas': formatDuration(workedMilliseconds(record, now)),
      Estado: record.endedAt ? 'Concluída' : 'Em curso',
    }));
    exportRowsToExcel(`assiduidade-${range.from}-a-${range.to}.xlsx`, 'Assiduidade', rows);
    notify('success', 'Assiduidade exportada em Excel.');
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Gestão de assiduidade" subtitle="Registe os horários de entrada, almoço, regresso e saída. O tempo de almoço é descontado das horas trabalhadas." />
      <div className="rounded-xl border border-[#E8EBEF] bg-white px-4 py-3 text-xs text-[#5E6C84]"><span className="font-semibold text-[#172B4D]">{scheduleLabel}:</span> Entrada {schedule.startTime} · Almoço {schedule.lunchStartTime}–{schedule.lunchEndTime} · Saída {schedule.endTime} <span className="ml-1">({schedule.workDays.map((day) => weekdays[day]).join(', ')})</span></div>
      <section className="rounded-2xl border border-[#E8EBEF] bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#6B778C]">{formatDatePT(today)}</p><h2 className="mt-1 text-xl font-bold text-[#172B4D]">{todayRecord ? todayRecord.endedAt ? 'Jornada concluída' : todayRecord.lunchStartedAt && !todayRecord.lunchEndedAt ? 'Está no intervalo de almoço' : 'A jornada está em curso' : 'Comece a sua jornada'}</h2><p className="mt-1 text-sm text-[#5E6C84]">{todayRecord ? `${formatDuration(workedMilliseconds(todayRecord, now))} de trabalho líquido` : 'Carregue no botão para registar a hora de entrada.'}</p></div>
          {next && <PrimaryButton onClick={() => void recordAttendance(next.key)}><next.icon className="h-4 w-4" />{next.label}</PrimaryButton>}
        </div>
        {todayRecord && <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[
          ['Entrada', todayRecord.startedAt], ['Início do almoço', todayRecord.lunchStartedAt], ['Regresso', todayRecord.lunchEndedAt], ['Saída', todayRecord.endedAt],
        ].map(([label, value]) => <div key={label} className="rounded-xl border border-[#E8EBEF] bg-[#F7F8FA] p-4"><p className="text-xs text-[#6B778C]">{label}</p><p className="mt-1 text-lg font-bold tabular-nums text-[#172B4D]">{formatTime(value)}</p></div>)}</div>}
      </section>

      <section className="space-y-3"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-base font-bold text-[#172B4D]">{team ? 'Registos da equipa' : 'Os meus registos'}</h2><p className="mt-1 text-xs text-[#6B778C]">As horas trabalhadas descontam o intervalo de almoço.</p></div>
        <div className="flex flex-wrap items-end gap-2">
          {team && <div><FieldLabel htmlFor="attendance-member">Colaborador</FieldLabel><select id="attendance-member" className={`${inputClassName} w-auto`} value={memberFilter} onChange={(event) => setMemberFilter(event.target.value)}><option value="">Todos</option>{dataset.members.map((member) => <option key={member.id} value={member.id}>{member.fullName}</option>)}</select></div>}
          <div><FieldLabel htmlFor="attendance-period">Período</FieldLabel><select id="attendance-period" className={`${inputClassName} w-auto`} value={period} onChange={(event) => setPeriod(event.target.value as AttendancePeriod)}>{ATTENDANCE_PERIODS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></div>
          {period === 'personalizado' && <>
            <div><FieldLabel htmlFor="attendance-from">De</FieldLabel><input id="attendance-from" type="date" className={inputClassName} value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} /></div>
            <div><FieldLabel htmlFor="attendance-to">Até</FieldLabel><input id="attendance-to" type="date" className={inputClassName} value={customTo} onChange={(event) => setCustomTo(event.target.value)} /></div>
          </>}
          <SecondaryButton onClick={exportAttendanceExcel}><Download className="h-4 w-4" />Exportar Excel</SecondaryButton>
        </div>
      </div>
      {records.length === 0 ? <EmptyState title="Ainda não há registos" description="As marcações feitas durante a jornada vão aparecer aqui." /> : <div className="overflow-x-auto rounded-xl border border-[#E8EBEF] bg-white"><table className="w-full text-left text-sm"><thead className="bg-[#F7F8FA] text-xs text-[#5E6C84]"><tr>{team && <th className="px-4 py-3">Colaborador</th>}<th className="px-4 py-3">Data</th><th className="px-4 py-3">Entrada</th><th className="px-4 py-3">Almoço</th><th className="px-4 py-3">Regresso</th><th className="px-4 py-3">Saída</th><th className="px-4 py-3">Horas líquidas</th></tr></thead><tbody className="divide-y divide-[#E8EBEF]">{records.map((record) => <tr key={record.id}>{team && <td className="px-4 py-3 font-medium">{memberName(record)}</td>}<td className="px-4 py-3">{formatDatePT(record.workDate)}</td><td className="px-4 py-3 tabular-nums">{formatTime(record.startedAt)}</td><td className="px-4 py-3 tabular-nums">{formatTime(record.lunchStartedAt)}</td><td className="px-4 py-3 tabular-nums">{formatTime(record.lunchEndedAt)}</td><td className="px-4 py-3 tabular-nums">{formatTime(record.endedAt)}</td><td className="px-4 py-3 font-semibold tabular-nums">{formatDuration(workedMilliseconds(record, now))}</td></tr>)}</tbody></table></div>}
      </section>
    </div>
  );
}
