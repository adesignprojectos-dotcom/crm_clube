import React, { useMemo, useState } from 'react';
import { Download, Printer, Send, Check, RotateCcw, Plus, Edit3, Eye } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { exportRowsToExcel, formatDatePT } from '../../lib/formatters';
import { EmptyState, FieldLabel, GhostButton, Modal, PrimaryButton, SecondaryButton, inputClassName } from '../../components/ui/Primitives';
import { AUTO_CONTACTED_PARTNER_SUBJECT } from './partnerContact';
import { getWorkspacePartnerStatuses } from '../intelligence/engine';

function dateInTimezone(value: string | Date, timezone: string | undefined = 'Africa/Luanda'): string {
  const zone = timezone ?? 'Africa/Luanda';
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(value));
  const part = (name: string) => parts.find((item) => item.type === name)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function dateTimeInTimezone(value: string | Date, timezone: string | undefined = 'Africa/Luanda'): string {
  const zone = timezone ?? 'Africa/Luanda';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(value));
  const part = (name: string) => parts.find((item) => item.type === name)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}

function dateTimeInTimezoneToIso(value: string, timezone: string | undefined = 'Africa/Luanda'): string {
  const zone = timezone ?? 'Africa/Luanda';
  const [datePart, timePart] = value.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  const targetUtc = Date.UTC(year, month - 1, day, hour, minute);
  let timestamp = targetUtc;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(timestamp));
    const part = (name: string) => Number(parts.find((item) => item.type === name)?.value || 0);
    const representedUtc = Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'));
    timestamp += targetUtc - representedUtc;
  }
  return new Date(timestamp).toISOString();
}

function responseMinutes(log: { occurredAt: string; responseAt?: string | null }): number | null {
  if (!log.responseAt) return null;
  const minutes = Math.round((new Date(log.responseAt).getTime() - new Date(log.occurredAt).getTime()) / 60_000);
  return Number.isFinite(minutes) && minutes >= 0 ? minutes : null;
}

function formatResponseDuration(minutes: number | null): string {
  if (minutes === null) return '—';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes ? `${hours} h ${remainingMinutes} min` : `${hours} h`;
}

function formatDateTime(value: string, timezone: string | undefined = 'Africa/Luanda'): string {
  return new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short', timeStyle: 'short', timeZone: timezone ?? 'Africa/Luanda' }).format(new Date(value));
}

const OUTCOMES: Record<string, string> = {
  positivo: 'Resposta positiva',
  neutro: 'Resposta neutra',
  sem_resposta: 'Sem resposta',
  negativo: 'Resposta negativa',
};

const OUTCOME_BADGE_CLASS: Record<string, string> = {
  positivo: 'bg-[#ECFDF5] text-[#047857]',
  neutro: 'bg-[#FFFBEB] text-[#B45309]',
  sem_resposta: 'bg-[#F1F3F7] text-[#6B778C]',
  negativo: 'bg-[#FEF2F2] text-[#B91C1C]',
};

const REPORT_STATUS_META: Record<string, { label: string; className: string }> = {
  submetido: { label: 'Submetido', className: 'bg-[#EFF6FF] text-[#1E3A8A]' },
  aprovado: { label: 'Aprovado', className: 'bg-[#ECFDF5] text-[#047857]' },
  devolvido: { label: 'Devolvido', className: 'bg-[#FEF2F2] text-[#B91C1C]' },
};

function partnerStatusBadgeClass(status: string): string {
  if (status === 'activo') return 'bg-[#ECFDF5] text-[#047857]';
  if (status === 'contactado') return 'bg-[#EFF6FF] text-[#1E3A8A]';
  if (['inactivo', 'encerrado', 'suspenso'].includes(status)) return 'bg-[#F1F3F7] text-[#6B778C]';
  return 'bg-[#FFFBEB] text-[#B45309]';
}

export function PartnerReportsPanel() {
  const { dataset, can, logCommunication, updateCommunicationLog, submitPartnerDailyReport, reviewPartnerDailyReport, notify } = useCRM();
  const localToday = dateInTimezone(new Date(), dataset?.workspace.timezone);
  const [fromDate, setFromDate] = useState(localToday);
  const [toDate, setToDate] = useState(localToday);
  const [partnerFilter, setPartnerFilter] = useState('');
  const [entryOpen, setEntryOpen] = useState(false);
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [detailLogId, setDetailLogId] = useState<string | null>(null);
  const [responseOnlyEdit, setResponseOnlyEdit] = useState(false);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ relationshipId: '', channel: 'WhatsApp', occurredAt: dateTimeInTimezone(new Date(), dataset?.workspace.timezone), responseAt: '', outcome: 'sem_resposta' as 'positivo' | 'neutro' | 'sem_resposta' | 'negativo' | '', approach: '', summary: '', nextSteps: '' });
  const partnerRelationships = dataset?.contactRelationships.filter((rel) => ['parceiro', 'potencial_parceiro'].includes(rel.relationshipType)) ?? [];
  const partnerLogs = dataset?.communicationLogs.filter((log) => log.relationshipId && partnerRelationships.some((rel) => rel.id === log.relationshipId)) ?? [];
  const filteredLogs = useMemo(() => partnerLogs.filter((log) => {
    const date = dateInTimezone(log.occurredAt, dataset?.workspace.timezone);
    if (fromDate && date < fromDate) return false;
    if (toDate && date > toDate) return false;
    if (partnerFilter && log.contactId !== partnerFilter) return false;
    return true;
  }).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)), [partnerLogs, fromDate, toDate, partnerFilter, dataset?.workspace.timezone]);
  const partnerStatuses = useMemo(
    () => getWorkspacePartnerStatuses(dataset?.workspace),
    [dataset?.workspace]
  );
  const partnerStatusLabelMap = useMemo(
    () => new Map(partnerStatuses.map((status) => [status.key, status.label])),
    [partnerStatuses]
  );
  if (!dataset) return null;

  const partners = partnerRelationships.map((rel) => ({ rel, contact: dataset.contacts.find((contact) => contact.id === rel.contactId) })).filter((item) => item.contact && !item.contact.archived);
  const firstLogIdByContact = new Map<string, string>();
  for (const log of [...partnerLogs].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))) {
    if (log.contactId && !firstLogIdByContact.has(log.contactId)) firstLogIdByContact.set(log.contactId, log.id);
  }
  const detailLog = detailLogId ? partnerLogs.find((log) => log.id === detailLogId) ?? null : null;
  const detailContact = detailLog?.contactId ? dataset.contacts.find((contact) => contact.id === detailLog.contactId) ?? null : null;
  const detailRelationship = detailLog?.relationshipId ? partnerRelationships.find((rel) => rel.id === detailLog.relationshipId) ?? null : null;
  const detailOwner = detailLog?.memberId ? dataset.members.find((member) => member.id === detailLog.memberId) ?? null : null;
  const ownTodayLogs = partnerLogs.filter((log) => log.memberId === dataset.currentMember.id && dateInTimezone(log.occurredAt, dataset.workspace.timezone) === localToday && !log.dailyReportId);
  const incompleteTodayLogs = ownTodayLogs.filter((log) => log.subject === AUTO_CONTACTED_PARTNER_SUBJECT && !log.summary.trim());
  const ownTodayReport = dataset.partnerDailyReports.find((report) => report.memberId === dataset.currentMember.id && report.workDate === localToday);
  const approvals = can('partnerReports.review') ? dataset.partnerDailyReports.filter((report) => report.status === 'submetido' && report.memberId !== dataset.currentMember.id) : [];
  const visibleOwnLogs = filteredLogs.filter((log) => !log.memberId || log.memberId === dataset.currentMember.id || can('partnerReports.review'));
  const responseLogs = visibleOwnLogs.map((log) => ({ log, minutes: responseMinutes(log) })).filter((item): item is { log: typeof visibleOwnLogs[number]; minutes: number } => item.minutes !== null);
  const averageResponseMinutes = responseLogs.length
    ? Math.round(responseLogs.reduce((total, item) => total + item.minutes, 0) / responseLogs.length)
    : null;
  const responseMetricsByPartner = [...new Set(responseLogs.map(({ log }) => log.contactId).filter((id): id is string => Boolean(id)))].map((contactId) => {
    const contact = dataset.contacts.find((item) => item.id === contactId);
    const partnerResponses = responseLogs.filter(({ log }) => log.contactId === contactId);
    return {
      contactId,
      name: contact?.fullName ?? 'Parceiro',
      count: partnerResponses.length,
      averageMinutes: Math.round(partnerResponses.reduce((total, item) => total + item.minutes, 0) / partnerResponses.length),
    };
  }).sort((a, b) => a.averageMinutes - b.averageMinutes);

  const outcomeCounts = {
    positivo: visibleOwnLogs.filter((log) => log.outcome === 'positivo').length,
    neutro: visibleOwnLogs.filter((log) => log.outcome === 'neutro').length,
    sem_resposta: visibleOwnLogs.filter((log) => log.outcome === 'sem_resposta').length,
    negativo: visibleOwnLogs.filter((log) => log.outcome === 'negativo').length,
  };
  const filteredPartner = partnerFilter ? dataset.contacts.find((contact) => contact.id === partnerFilter) : null;
  const isGlobalReport = !partnerFilter;

  const exportReport = () => {
    if (!visibleOwnLogs.length) { notify('info', 'Não há contactos neste filtro para exportar.'); return; }
    const rows = visibleOwnLogs.map((log) => {
      const contact = dataset.contacts.find((item) => item.id === log.contactId);
      const relationship = partnerRelationships.find((item) => item.id === log.relationshipId);
      const owner = dataset.members.find((item) => item.id === log.memberId);
      const dailyReport = dataset.partnerDailyReports.find((item) => item.id === log.dailyReportId);
      return {
        'Contacto': contact?.fullName ?? '',
        'Estado': relationship ? partnerStatusLabelMap.get(relationship.status) || relationship.status : '',
        'Canal contactado': log.channel,
        '1ª abordagem enviada': log.contactId && firstLogIdByContact.get(log.contactId) === log.id ? 'Sim' : 'Não',
        'Data e hora': formatDateTime(log.occurredAt, dataset.workspace.timezone),
        'Resultado': OUTCOMES[log.outcome] ?? log.outcome,
        'Respondeu': log.responseAt ? 'Sim' : 'Não',
        'Data/hora da resposta': log.responseAt ? formatDateTime(log.responseAt, dataset.workspace.timezone) : '',
        'Feedback preenchido': log.summary.trim() ? 'Sim' : 'Não',
        'Feedback / resumo': log.summary,
        'Próximos passos': log.nextSteps ?? '',
        'Responsável': owner?.fullName ?? '',
        'Tipo de parceiro': relationship?.relationshipType ?? '',
        'Tempo de resposta': formatResponseDuration(responseMinutes(log)),
        'Estado do relatório': dailyReport?.status ?? 'Por submeter',
        'Observação da revisão': dailyReport?.reviewNote ?? '',
      };
    });
    exportRowsToExcel(`relatorio-parceiros-${fromDate || 'inicio'}-${toDate || 'hoje'}.xlsx`, 'Contactos', rows);
  };

  const submitEntry = async (event: React.FormEvent) => {
    event.preventDefault();
    if (responseOnlyEdit && editingLogId) {
      const existingLog = dataset.communicationLogs.find((log) => log.id === editingLogId);
      if (!existingLog || !form.responseAt) { notify('error', 'Indique a data e hora da resposta.'); return; }
      if (!form.outcome) { notify('error', 'Seleccione o resultado da resposta.'); return; }
      const responseAt = dateTimeInTimezoneToIso(form.responseAt, dataset.workspace.timezone);
      if (responseAt < existingLog.occurredAt) { notify('error', 'A hora da resposta não pode ser anterior à hora do contacto.'); return; }
      const saved = await updateCommunicationLog(editingLogId, { responseAt, outcome: form.outcome });
      if (!saved) return;
      setEntryOpen(false);
      setEditingLogId(null);
      setResponseOnlyEdit(false);
      return;
    }
    const relationship = partnerRelationships.find((item) => item.id === form.relationshipId);
    if (!relationship) { notify('error', 'Seleccione o parceiro contactado.'); return; }
    if (!form.summary.trim()) { notify('error', 'Preencha o feedback do contacto.'); return; }
    if (!form.outcome) { notify('error', 'Seleccione o resultado do contacto.'); return; }
    if (form.responseAt && dateTimeInTimezoneToIso(form.responseAt, dataset.workspace.timezone) < dateTimeInTimezoneToIso(form.occurredAt, dataset.workspace.timezone)) { notify('error', 'A hora da resposta não pode ser anterior à hora do contacto.'); return; }
    const values = {
      relationshipId: relationship.id,
      contactId: relationship.contactId,
      channel: form.channel,
      direction: 'saida' as const,
      occurredAt: dateTimeInTimezoneToIso(form.occurredAt, dataset.workspace.timezone),
      responseAt: form.responseAt ? dateTimeInTimezoneToIso(form.responseAt, dataset.workspace.timezone) : null,
      outcome: form.outcome,
      approach: form.approach,
      summary: form.summary,
      nextSteps: form.nextSteps,
    };
    const saved = editingLogId ? await updateCommunicationLog(editingLogId, values) : await logCommunication(values);
    if (!saved) return;
    setEntryOpen(false);
    setEditingLogId(null);
    setResponseOnlyEdit(false);
    setForm({ relationshipId: '', channel: 'WhatsApp', occurredAt: dateTimeInTimezone(new Date(), dataset.workspace.timezone), responseAt: '', outcome: 'sem_resposta', approach: '', summary: '', nextSteps: '' });
  };

  return (
    <div className="partner-report-print space-y-5">
      <section className="partner-report-print-only rounded-xl border border-[#E8EBEF] bg-white p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#F96326]">{dataset.workspace.name}</p>
            <h2 className="mt-1 text-xl font-bold text-[#172B4D]">Relatório de contactos com parceiros</h2>
            <p className="mt-1 text-sm text-[#5E6C84]">
              {isGlobalReport
                ? 'Todos os parceiros'
                : `Parceiro: ${filteredPartner?.fullName ?? 'seleccionado'}`}
            </p>
          </div>
          <div className="text-right text-xs leading-5 text-[#5E6C84]">
            <p>Período: {fromDate ? formatDatePT(fromDate) : 'sem início'} – {toDate ? formatDatePT(toDate) : 'sem fim'}</p>
            <p>Gerado em {formatDateTime(new Date().toISOString(), dataset.workspace.timezone)}</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Contactos registados', visibleOwnLogs.length],
            ['Respostas positivas', outcomeCounts.positivo],
            ['Sem resposta', outcomeCounts.sem_resposta],
            ['Tempo médio de resposta', formatResponseDuration(averageResponseMinutes)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] px-3 py-2">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6B778C]">{label}</p>
              <p className="mt-0.5 text-base font-bold text-[#172B4D]">{value}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="rounded-xl border border-[#E8EBEF] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#172B4D]">Relatório de contactos com parceiros</h2>
            <p className="mt-1 max-w-2xl text-xs text-[#5E6C84]">Registe a abordagem e o feedback de cada contacto. No fim do dia, envie o relatório para aprovação.</p>
            <p className="partner-report-range mt-2 text-xs font-medium text-[#5E6C84]">Período: {fromDate ? formatDatePT(fromDate) : 'sem início'} – {toDate ? formatDatePT(toDate) : 'sem fim'} · Parceiro: {partnerFilter ? dataset.contacts.find((contact) => contact.id === partnerFilter)?.fullName ?? 'seleccionado' : 'todos'}</p>
          </div>
          <div className="partner-report-no-print flex flex-wrap gap-2">
            <GhostButton onClick={() => window.print()}><Printer className="h-4 w-4" />Imprimir</GhostButton>
            <SecondaryButton onClick={exportReport}><Download className="h-4 w-4" />Exportar Excel</SecondaryButton>
            <PrimaryButton onClick={() => { setResponseOnlyEdit(false); setEditingLogId(null); setForm((prev) => ({ ...prev, relationshipId: prev.relationshipId || partnerRelationships[0]?.id || '', occurredAt: dateTimeInTimezone(new Date(), dataset.workspace.timezone) })); setEntryOpen(true); }}><Plus className="h-4 w-4" />Registar contacto</PrimaryButton>
          </div>
        </div>
        <div className="partner-report-no-print mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div><FieldLabel>De</FieldLabel><input type="date" className={inputClassName} value={fromDate} onChange={(event) => setFromDate(event.target.value)} /></div>
          <div><FieldLabel>Até</FieldLabel><input type="date" className={inputClassName} value={toDate} onChange={(event) => setToDate(event.target.value)} /></div>
          <div className="sm:col-span-2"><FieldLabel>Parceiro</FieldLabel><select className={inputClassName} value={partnerFilter} onChange={(event) => setPartnerFilter(event.target.value)}><option value="">Todos os parceiros</option>{[...new Map(partners.map(({ contact }) => [contact!.id, contact!])).values()].map((contact) => <option key={contact.id} value={contact.id}>{contact.fullName}</option>)}</select></div>
        </div>
      </div>

      <div className="partner-report-no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-4">
        <div><p className="text-sm font-bold text-[#9A3412]">Relatório de hoje</p><p className="mt-1 text-xs text-[#7C4A2D]">{ownTodayLogs.length} contacto(s) ainda por incluir no relatório diário.</p>{incompleteTodayLogs.length > 0 && <p className="mt-1 text-xs font-semibold text-[#9A3412]">Preencha o feedback de {incompleteTodayLogs.length} contacto(s) marcado(s) como contactado antes de enviar.</p>}{ownTodayReport && <p className="mt-1 text-xs font-semibold text-[#7C4A2D]">Estado: {ownTodayReport.status === 'submetido' ? 'A aguardar aprovação' : ownTodayReport.status === 'aprovado' ? 'Aprovado' : 'Devolvido para revisão'}{ownTodayReport.reviewNote ? ` · ${ownTodayReport.reviewNote}` : ''}</p>}</div>
        {(!ownTodayReport || ownTodayReport.status === 'devolvido') && <PrimaryButton disabled={!ownTodayLogs.length || incompleteTodayLogs.length > 0} onClick={() => void submitPartnerDailyReport(localToday)}><Send className="h-4 w-4" />Enviar para aprovação</PrimaryButton>}
      </div>

      {approvals.length > 0 && <section className="partner-report-no-print rounded-xl border border-[#E8EBEF] bg-white p-5"><h3 className="text-sm font-bold text-[#172B4D]">Relatórios por aprovar</h3><div className="mt-3 divide-y divide-[#E8EBEF]">{approvals.map((report) => {
        const owner = dataset.members.find((item) => item.id === report.memberId);
        const entries = partnerLogs.filter((log) => log.dailyReportId === report.id);
        return <div key={report.id} className="flex flex-wrap items-start justify-between gap-3 py-3"><div className="min-w-[260px] flex-1"><p className="text-sm font-semibold text-[#172B4D]">{owner?.fullName ?? 'Colaborador'} · {formatDatePT(report.workDate)}</p><p className="text-xs text-[#6B778C]">{entries.length} contacto(s) · enviado {new Date(report.submittedAt).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}</p><div className="mt-2 space-y-2">{entries.map((entry) => <div key={entry.id} className="rounded-lg bg-[#F7F8FA] px-3 py-2 text-xs"><p className="font-semibold text-[#172B4D]">{dataset.contacts.find((contact) => contact.id === entry.contactId)?.fullName ?? 'Parceiro'} · {entry.channel} · {OUTCOMES[entry.outcome] ?? entry.outcome}</p><p className="mt-1 text-[#5E6C84]">Abordagem: {entry.approach || '—'}</p><p className="mt-1 whitespace-pre-wrap text-[#5E6C84]">Feedback: {entry.summary}</p>{entry.nextSteps && <p className="mt-1 text-[#5E6C84]">Próximos passos: {entry.nextSteps}</p>}</div>)}</div><input className={`${inputClassName} mt-2 max-w-md`} placeholder="Observação (opcional)" value={reviewNotes[report.id] ?? ''} onChange={(event) => setReviewNotes((prev) => ({ ...prev, [report.id]: event.target.value }))} /></div><div className="flex gap-2"><SecondaryButton onClick={() => void reviewPartnerDailyReport(report.id, 'devolvido', reviewNotes[report.id] ?? '')}><RotateCcw className="h-4 w-4" />Devolver</SecondaryButton><PrimaryButton onClick={() => void reviewPartnerDailyReport(report.id, 'aprovado', reviewNotes[report.id] ?? '')}><Check className="h-4 w-4" />Aprovar</PrimaryButton></div></div>;
      })}</div></section>}

      <section className="rounded-xl border border-[#E8EBEF] bg-white p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-[#F7F8FA] p-4"><p className="text-xs text-[#6B778C]">Respostas com horário registado</p><p className="mt-1 text-xl font-bold text-[#172B4D]">{responseLogs.length}</p></div>
          <div className="rounded-lg bg-[#F7F8FA] p-4"><p className="text-xs text-[#6B778C]">Tempo médio até à resposta</p><p className="mt-1 text-xl font-bold text-[#172B4D]">{formatResponseDuration(averageResponseMinutes)}</p></div>
        </div>
        {responseMetricsByPartner.length > 0 && <div className="mt-5"><h3 className="text-sm font-bold text-[#172B4D]">Tempo de resposta por parceiro</h3><div className="mt-2 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs text-[#6B778C]"><tr><th className="px-3 py-2">Parceiro</th><th className="px-3 py-2">Respostas</th><th className="px-3 py-2">Média de resposta</th></tr></thead><tbody className="divide-y divide-[#E8EBEF]">{responseMetricsByPartner.map((item) => <tr key={item.contactId}><td className="px-3 py-2 font-medium text-[#172B4D]">{item.name}</td><td className="px-3 py-2">{item.count}</td><td className="px-3 py-2">{formatResponseDuration(item.averageMinutes)}</td></tr>)}</tbody></table></div></div>}
        {responseLogs.length === 0 && <p className="mt-3 text-xs text-[#6B778C]">Registe a data e hora da resposta para começar a acompanhar esta métrica.</p>}
      </section>

      {!isGlobalReport && visibleOwnLogs.length > 0 && (
        <section className="partner-report-print-only rounded-xl border border-[#E8EBEF] bg-white p-5">
          <h3 className="text-sm font-bold text-[#172B4D]">Resumo de contactos — {filteredPartner?.fullName ?? 'Parceiro'}</h3>
          <p className="mt-1 text-xs text-[#5E6C84]">
            {visibleOwnLogs.length} contacto(s) · {outcomeCounts.positivo} positiva(s) · {outcomeCounts.neutro} neutra(s) · {outcomeCounts.sem_resposta} sem resposta · {outcomeCounts.negativo} negativa(s)
          </p>
          <div className="mt-3 overflow-x-auto">
            <table>
              <thead><tr><th>Data e hora</th><th>Método</th><th>Resultado</th><th>Feedback</th><th>Tempo de resposta</th></tr></thead>
              <tbody>
                {visibleOwnLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap">{formatDateTime(log.occurredAt, dataset.workspace.timezone)}</td>
                    <td className="whitespace-nowrap">{log.channel}</td>
                    <td className="whitespace-nowrap">{OUTCOMES[log.outcome] ?? log.outcome}</td>
                    <td>{log.summary}</td>
                    <td className="whitespace-nowrap">{formatResponseDuration(responseMinutes(log))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {visibleOwnLogs.length === 0 ? <EmptyState title="Sem contactos neste período" description="Altere as datas ou registe o primeiro contacto com um parceiro." actionLabel="Registar contacto" onAction={() => { setResponseOnlyEdit(false); setEditingLogId(null); setEntryOpen(true); }} /> : <div className={`overflow-hidden rounded-xl border border-[#E8EBEF] bg-white shadow-sm ${isGlobalReport ? '' : 'partner-report-no-print'}`}><div className="flex items-center justify-between gap-3 border-b border-[#E8EBEF] px-4 py-3"><p className="text-xs font-semibold text-[#6B778C]">{visibleOwnLogs.length} contacto(s) no período seleccionado</p><p className="hidden text-[11px] text-[#9AA5B8] sm:block">Clique numa linha para ver detalhes</p></div><div className="max-h-[70vh] overflow-auto"><table className="w-full min-w-[1150px] text-left text-sm"><thead className="sticky top-0 z-10 bg-[#F7F8FA] text-[11px] font-bold uppercase tracking-wider text-[#6B778C] shadow-[inset_0_-1px_0_#E8EBEF]"><tr><th className="whitespace-nowrap px-4 py-3">Contacto</th><th className="whitespace-nowrap px-4 py-3">Estado</th><th className="whitespace-nowrap px-4 py-3">Canal contactado</th><th className="whitespace-nowrap px-4 py-3">1ª abordagem</th><th className="whitespace-nowrap px-4 py-3">Data/hora</th><th className="whitespace-nowrap px-4 py-3">Resultado</th><th className="whitespace-nowrap px-4 py-3">Respondeu</th><th className="px-4 py-3">Feedback / resumo</th><th className="px-4 py-3">Próximos passos</th><th className="whitespace-nowrap px-4 py-3">Responsável</th><th className="whitespace-nowrap px-4 py-3">Relatório diário</th><th className="partner-report-no-print whitespace-nowrap px-4 py-3">Ações</th></tr></thead><tbody className="divide-y divide-[#EEF1F5]">{visibleOwnLogs.map((log) => {
        const contact = dataset.contacts.find((item) => item.id === log.contactId);
        const report = dataset.partnerDailyReports.find((item) => item.id === log.dailyReportId);
        const owner = dataset.members.find((item) => item.id === log.memberId);
        const relationship = partnerRelationships.find((item) => item.id === log.relationshipId);
        const isFirstApproach = Boolean(log.contactId && firstLogIdByContact.get(log.contactId) === log.id);
        const hasFeedback = Boolean(log.summary.trim());
        const contactInitials = (contact?.fullName ?? 'P').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'P';
        const reportMeta = report ? REPORT_STATUS_META[report.status] : null;
        return (
          <tr key={log.id} tabIndex={0} className="cursor-pointer transition-colors hover:bg-[#F7F8FA] focus-visible:bg-[#F7F8FA] focus-visible:outline-none" onClick={() => setDetailLogId(log.id)} onKeyDown={(event) => { if (event.key === 'Enter') setDetailLogId(log.id); }}>
            <td className="px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#172B4D] text-[11px] font-bold text-white" aria-hidden="true">{contactInitials}</span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#172B4D]">{contact?.fullName ?? 'Parceiro'}</p>
                  <p className="text-[11px] text-[#9AA5B8]">{relationship?.relationshipType === 'potencial_parceiro' ? 'Potencial parceiro' : 'Parceiro'}</p>
                </div>
              </div>
            </td>
            <td className="px-4 py-3 text-xs">
              {relationship ? (
                <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${partnerStatusBadgeClass(relationship.status)}`}>
                  {partnerStatusLabelMap.get(relationship.status) || relationship.status}
                </span>
              ) : <span className="text-[#9AA5B8]">—</span>}
            </td>
            <td className="px-4 py-3"><span className="inline-flex items-center rounded-full bg-[#F1F3F7] px-2.5 py-1 text-[11px] font-semibold text-[#5E6C84]">{log.channel}</span></td>
            <td className="px-4 py-3"><span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${isFirstApproach ? 'bg-[#ECFDF5] text-[#047857]' : 'bg-[#F1F3F7] text-[#6B778C]'}`}>{isFirstApproach ? 'Sim' : 'Não'}</span></td>
            <td className="whitespace-nowrap px-4 py-3 text-xs text-[#5E6C84]">{formatDateTime(log.occurredAt, dataset.workspace.timezone)}</td>
            <td className="px-4 py-3"><span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${OUTCOME_BADGE_CLASS[log.outcome] ?? 'bg-[#F1F3F7] text-[#6B778C]'}`}>{OUTCOMES[log.outcome] ?? log.outcome}</span></td>
            <td className="px-4 py-3"><span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${log.responseAt ? 'bg-[#ECFDF5] text-[#047857]' : 'bg-[#F1F3F7] text-[#6B778C]'}`}>{log.responseAt ? 'Sim' : 'Não'}</span></td>
            <td className="max-w-[220px] px-4 py-3">
              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${hasFeedback ? 'bg-[#ECFDF5] text-[#047857]' : 'bg-[#F1F3F7] text-[#6B778C]'}`}>{hasFeedback ? 'Preenchido' : 'Vazio'}</span>
              {hasFeedback && <p className="mt-1 line-clamp-2 text-xs text-[#5E6C84]">{log.summary}</p>}
            </td>
            <td className="max-w-[180px] px-4 py-3"><p className="line-clamp-2 text-xs text-[#5E6C84]">{log.nextSteps?.trim() ? log.nextSteps : '—'}</p></td>
            <td className="px-4 py-3 text-xs text-[#5E6C84]">{owner?.fullName ?? '—'}</td>
            <td className="px-4 py-3 text-xs">
              {reportMeta ? (
                <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${reportMeta.className}`}>{reportMeta.label}</span>
              ) : log.memberId === dataset.currentMember.id ? (
                <span className="inline-flex items-center rounded-full bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-semibold text-[#B45309]">Por submeter</span>
              ) : <span className="text-[#9AA5B8]">—</span>}
            </td><td className="partner-report-no-print px-4 py-3" onClick={(event) => event.stopPropagation()}><div className="flex flex-wrap gap-1"><GhostButton ariaLabel="Ver detalhes do contacto" onClick={() => setDetailLogId(log.id)}><Eye className="h-3.5 w-3.5" />Detalhes</GhostButton>{log.memberId === dataset.currentMember.id && !log.dailyReportId && <GhostButton ariaLabel="Editar contacto" onClick={() => { setResponseOnlyEdit(false); setEditingLogId(log.id); setForm({ relationshipId: log.relationshipId ?? '', channel: log.channel, occurredAt: dateTimeInTimezone(log.occurredAt, dataset.workspace.timezone), responseAt: log.responseAt ? dateTimeInTimezone(log.responseAt, dataset.workspace.timezone) : '', outcome: log.subject === AUTO_CONTACTED_PARTNER_SUBJECT && !log.summary.trim() ? '' : log.outcome, approach: log.approach ?? '', summary: log.summary, nextSteps: log.nextSteps ?? '' }); setEntryOpen(true); }}><Edit3 className="h-3.5 w-3.5" />Editar</GhostButton>}{log.memberId === dataset.currentMember.id && log.dailyReportId && <GhostButton ariaLabel="Registar resposta do parceiro" onClick={() => { setResponseOnlyEdit(true); setEditingLogId(log.id); setForm({ relationshipId: log.relationshipId ?? '', channel: log.channel, occurredAt: dateTimeInTimezone(log.occurredAt, dataset.workspace.timezone), responseAt: log.responseAt ? dateTimeInTimezone(log.responseAt, dataset.workspace.timezone) : '', outcome: log.responseAt ? log.outcome : log.outcome === 'sem_resposta' ? 'neutro' : log.outcome, approach: '', summary: '', nextSteps: '' }); setEntryOpen(true); }}><Edit3 className="h-3.5 w-3.5" />{log.responseAt ? 'Editar resposta' : 'Registar resposta'}</GhostButton>}</div></td>
          </tr>
        );
      })}</tbody></table></div></div>}

      <Modal open={entryOpen} onClose={() => { setEntryOpen(false); setEditingLogId(null); setResponseOnlyEdit(false); }} title={responseOnlyEdit ? 'Registar resposta do parceiro' : editingLogId ? 'Completar relatório de contacto' : 'Registar contacto com parceiro'}>
        <form className="space-y-4" onSubmit={(event) => void submitEntry(event)}>
          {responseOnlyEdit ? <>
            <p className="rounded-lg bg-[#F7F8FA] p-3 text-xs text-[#5E6C84]">O contacto já foi submetido no relatório diário. Pode actualizar a resposta recebida e o tempo de resposta.</p>
            <div className="grid gap-3 sm:grid-cols-2"><div><FieldLabel required>Data e hora da resposta</FieldLabel><input required type="datetime-local" className={inputClassName} value={form.responseAt} onChange={(event) => setForm({ ...form, responseAt: event.target.value })} /></div><div><FieldLabel>Resultado</FieldLabel><select className={inputClassName} value={form.outcome} onChange={(event) => setForm({ ...form, outcome: event.target.value as typeof form.outcome })}><option value="positivo">Resposta positiva</option><option value="neutro">Resposta neutra</option><option value="negativo">Resposta negativa</option></select></div></div>
          </> : <>
          <div><FieldLabel required>Parceiro contactado</FieldLabel><select required disabled={Boolean(editingLogId)} className={inputClassName} value={form.relationshipId} onChange={(event) => setForm({ ...form, relationshipId: event.target.value })}><option value="">Seleccione um parceiro</option>{partners.map(({ rel, contact }) => <option key={rel.id} value={rel.id}>{contact?.fullName}</option>)}</select></div>
          <div className="grid gap-3 sm:grid-cols-2"><div><FieldLabel>Método</FieldLabel><select className={inputClassName} value={form.channel} onChange={(event) => setForm({ ...form, channel: event.target.value })}>{Array.from(new Set([...(dataset.workspace.strategyConfig.channels ?? ['WhatsApp', 'Telefone', 'Email', 'Reunião']), form.channel])).map((channel) => <option key={channel} value={channel}>{channel}</option>)}</select></div><div><FieldLabel>Data e hora do contacto</FieldLabel><input required type="datetime-local" className={inputClassName} value={form.occurredAt} onChange={(event) => setForm({ ...form, occurredAt: event.target.value })} /></div></div>
          <div><FieldLabel required>Abordagem</FieldLabel><textarea required rows={2} className={inputClassName} placeholder="Como iniciou e conduziu a conversa?" value={form.approach} onChange={(event) => setForm({ ...form, approach: event.target.value })} /></div>
          <div className="grid gap-3 sm:grid-cols-2"><div><FieldLabel required>Resultado</FieldLabel><select required className={inputClassName} value={form.outcome} onChange={(event) => setForm({ ...form, outcome: event.target.value as typeof form.outcome })}><option value="">Seleccione o resultado</option><option value="positivo">Resposta positiva</option><option value="neutro">Resposta neutra</option><option value="sem_resposta">Sem resposta</option><option value="negativo">Resposta negativa</option></select></div><div><FieldLabel>Data e hora da resposta (se já respondeu)</FieldLabel><input type="datetime-local" className={inputClassName} value={form.responseAt} onChange={(event) => setForm({ ...form, responseAt: event.target.value })} /></div></div>
          <div><FieldLabel required>Feedback / resumo</FieldLabel><textarea required rows={3} className={inputClassName} value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} /></div>
          <div><FieldLabel>Próximos passos</FieldLabel><textarea rows={2} className={inputClassName} value={form.nextSteps} onChange={(event) => setForm({ ...form, nextSteps: event.target.value })} /></div>
          </>}
          <div className="flex justify-end gap-2"><GhostButton onClick={() => { setEntryOpen(false); setEditingLogId(null); setResponseOnlyEdit(false); }}>Cancelar</GhostButton><PrimaryButton type="submit">{responseOnlyEdit ? 'Guardar resposta' : editingLogId ? 'Guardar alterações' : 'Guardar contacto'}</PrimaryButton></div>
        </form>
      </Modal>

      <Modal open={Boolean(detailLog)} onClose={() => setDetailLogId(null)} title={detailContact?.fullName ?? 'Detalhes do contacto'} subtitle={detailLog ? `${detailLog.channel} · ${formatDateTime(detailLog.occurredAt, dataset.workspace.timezone)}` : undefined}>
        {detailLog && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 text-xs">
              {detailRelationship && <span className="rounded-full bg-[#FFF7ED] px-2.5 py-1 font-semibold text-[#9A3412]">{partnerStatusLabelMap.get(detailRelationship.status) || detailRelationship.status}</span>}
              <span className="rounded-full bg-[#F1F3F7] px-2.5 py-1 font-semibold text-[#5E6C84]">{OUTCOMES[detailLog.outcome] ?? detailLog.outcome}</span>
              <span className="rounded-full bg-[#F1F3F7] px-2.5 py-1 font-semibold text-[#5E6C84]">1ª abordagem: {detailLog.contactId && firstLogIdByContact.get(detailLog.contactId) === detailLog.id ? 'Sim' : 'Não'}</span>
              <span className="rounded-full bg-[#F1F3F7] px-2.5 py-1 font-semibold text-[#5E6C84]">Responsável: {detailOwner?.fullName ?? '—'}</span>
            </div>
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#6B778C]">Abordagem</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm text-[#172B4D]">{detailLog.approach || '—'}</p>
            </section>
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#6B778C]">Resposta do parceiro</h3>
              <p className="mt-1 text-sm text-[#172B4D]">{detailLog.responseAt ? `Sim · ${formatDateTime(detailLog.responseAt, dataset.workspace.timezone)}` : 'Não registada'}</p>
            </section>
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#6B778C]">Feedback / resumo</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm text-[#172B4D]">{detailLog.summary.trim() ? detailLog.summary : '—'}</p>
            </section>
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#6B778C]">Próximos passos</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm text-[#172B4D]">{detailLog.nextSteps?.trim() ? detailLog.nextSteps : '—'}</p>
            </section>
          </div>
        )}
      </Modal>
    </div>
  );
}
