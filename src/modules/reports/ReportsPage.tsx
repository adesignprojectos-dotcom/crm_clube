import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Download,
  Filter,
  X,
} from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { exportRowsToExcel, formatCurrency } from '../../lib/formatters';
import { ROLE_LABELS } from '../../lib/rbac';
import {
  ActivityTargetBarChart,
  BillingFlowChart,
  DeltaBadge,
  DotMatrixHeatmap,
  RevenueComparisonChart,
  SparklineKpiCard,
  computeDelta,
  computePointDelta,
  formatShortNumber,
  type ActivityBarPoint,
  type BillingStage,
  type DotHeatmapDay,
  type RevenuePoint,
} from './ReportsCharts';

type PeriodKey = 'quarter' | 'month' | 'week';
type RevenueRangeKey = '1M' | '3M' | '6M' | '1A';
type ActivityRangeKey = 'week' | 'month';
type ActivityCategoryKey = 'all' | 'tasks' | 'interactions' | 'sales';
type HealthTabKey = 'geral' | 'equipa' | 'tarefas';
type SaleStatusFilter = 'all' | 'pago' | 'parcial' | 'pendente';

const PERIOD_DAYS: Record<PeriodKey, number> = {
  quarter: 90,
  month: 30,
  week: 7,
};

const PERIOD_LABELS: Record<PeriodKey, string> = {
  quarter: 'Últimos 90 dias',
  month: 'Últimos 30 dias',
  week: 'Últimos 7 dias',
};

const PERIOD_PREV_LABELS: Record<PeriodKey, string> = {
  quarter: '90 dias anteriores',
  month: '30 dias anteriores',
  week: '7 dias anteriores',
};

const REVENUE_RANGE_DAYS: Record<RevenueRangeKey, number> = {
  '1M': 30,
  '3M': 90,
  '6M': 180,
  '1A': 365,
};

const TASK_STATUS_LABELS: Record<string, string> = {
  concluida: 'Concluídas',
  em_andamento: 'Em curso',
  pendente: 'Pendentes',
  atrasada: 'Atrasadas',
  cancelada: 'Canceladas',
};

const REC_PRIORITY_LABELS: Record<string, string> = {
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
};

const WEEKDAY_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const MONTH_SHORT_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseTimestamp(raw: string | null | undefined): number {
  if (!raw) return Number.NaN;
  return new Date(raw).getTime();
}

function inWindow(raw: string | null | undefined, startMs: number, endMs: number): boolean {
  const t = parseTimestamp(raw);
  return Number.isFinite(t) && t >= startMs && t < endMs;
}

function buildSparklineSeries<T>(
  items: T[],
  startMs: number,
  endMs: number,
  bucketCount: number,
  getDate: (item: T) => string | null | undefined,
  getValue: (item: T) => number = () => 1
): number[] {
  const span = Math.max(1, endMs - startMs);
  const buckets = Array.from({ length: bucketCount }, () => 0);
  for (const item of items) {
    const t = parseTimestamp(getDate(item));
    if (!Number.isFinite(t) || t < startMs || t >= endMs) continue;
    const idx = Math.min(bucketCount - 1, Math.floor(((t - startMs) / span) * bucketCount));
    buckets[idx] += getValue(item);
  }
  return buckets;
}

function formatCompactMoney(amount: number, currency: string): string {
  const short = formatShortNumber(amount);
  const symbol = currency === 'AOA' ? 'Kz' : currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency;
  return currency === 'EUR' || currency === 'USD' ? `${symbol}${short}` : `${short} ${symbol}`;
}

export function ReportsPage() {
  const { dataset, can, setActiveModule, notify } = useCRM();

  const [period, setPeriod] = useState<PeriodKey>('quarter');
  const [revenueRange, setRevenueRange] = useState<RevenueRangeKey>('3M');
  const [activityRange, setActivityRange] = useState<ActivityRangeKey>('week');
  const [activityCategory, setActivityCategory] = useState<ActivityCategoryKey>('all');
  const [healthTab, setHealthTab] = useState<HealthTabKey>('geral');

  const [selectedMemberId, setSelectedMemberId] = useState<string>('all');
  const [saleStatusFilter, setSaleStatusFilter] = useState<SaleStatusFilter>('all');

  const [filterOpen, setFilterOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const filterRef = useRef<HTMLDivElement | null>(null);
  const exportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (filterRef.current && !filterRef.current.contains(target)) setFilterOpen(false);
      if (exportRef.current && !exportRef.current.contains(target)) setExportOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFilterOpen(false);
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  // Sincroniza o intervalo do gráfico de receita quando o período global muda
  const handleSelectPeriod = (next: PeriodKey) => {
    setPeriod(next);
    if (next === 'quarter') setRevenueRange('3M');
    else if (next === 'month') setRevenueRange('1M');
    else setRevenueRange('1M');
  };

  const nowMs = useMemo(() => {
    const end = startOfDay(new Date());
    end.setDate(end.getDate() + 1);
    return end.getTime();
  }, []);

  const periodDays = PERIOD_DAYS[period];
  const currentStartMs = nowMs - periodDays * 86_400_000;
  const previousStartMs = currentStartMs - periodDays * 86_400_000;

  const filteredData = useMemo(() => {
    if (!dataset) return null;

    const matchesMember = (ownerId?: string | null) =>
      selectedMemberId === 'all' || ownerId === selectedMemberId;

    const nonCancelledSales = dataset.sales.filter(
      (s) =>
        s.status !== 'cancelada' &&
        matchesMember(s.ownerMemberId) &&
        (saleStatusFilter === 'all' || s.status === saleStatusFilter)
    );

    const periodSales = nonCancelledSales.filter((s) =>
      inWindow(s.saleDate || s.createdAt, currentStartMs, nowMs)
    );
    const prevPeriodSales = nonCancelledSales.filter((s) =>
      inWindow(s.saleDate || s.createdAt, previousStartMs, currentStartMs)
    );

    const scopedContacts = dataset.contacts.filter((c) => matchesMember(c.ownerMemberId));
    const periodContacts = scopedContacts.filter((c) => inWindow(c.createdAt, currentStartMs, nowMs));
    const prevPeriodContacts = scopedContacts.filter((c) => inWindow(c.createdAt, previousStartMs, currentStartMs));

    const scopedTasks = dataset.tasks.filter((t) => matchesMember(t.ownerMemberId));
    const periodTasks = scopedTasks.filter((t) => inWindow(t.createdAt, currentStartMs, nowMs));
    const prevPeriodTasks = scopedTasks.filter((t) => inWindow(t.createdAt, previousStartMs, currentStartMs));

    const scopedLogs = dataset.communicationLogs.filter((l) => matchesMember(l.memberId));

    return {
      nonCancelledSales,
      periodSales,
      prevPeriodSales,
      scopedContacts,
      periodContacts,
      prevPeriodContacts,
      scopedTasks,
      periodTasks,
      prevPeriodTasks,
      scopedLogs,
    };
  }, [dataset, selectedMemberId, saleStatusFilter, currentStartMs, previousStartMs, nowMs]);

  // Dados da curva comparativa de receita (independente via selector 1M/3M/6M/1A)
  const revenueAnalytics = useMemo(() => {
    if (!filteredData) return null;
    const days = REVENUE_RANGE_DAYS[revenueRange];
    const bucketCount = revenueRange === '1M' ? 10 : revenueRange === '3M' ? 12 : revenueRange === '6M' ? 12 : 12;
    const rangeStart = nowMs - days * 86_400_000;
    const prevStart = rangeStart - days * 86_400_000;
    const bucketSpan = (days * 86_400_000) / bucketCount;

    const points: RevenuePoint[] = Array.from({ length: bucketCount }, (_, i) => {
      const bStart = rangeStart + i * bucketSpan;
      const bEnd = bStart + bucketSpan;
      const pStart = prevStart + i * bucketSpan;
      const pEnd = pStart + bucketSpan;
      const d = new Date(bStart);

      const currentVal = filteredData.nonCancelledSales
        .filter((s) => inWindow(s.saleDate || s.createdAt, bStart, bEnd))
        .reduce((sum, s) => sum + s.finalAmount, 0);

      const previousVal = filteredData.nonCancelledSales
        .filter((s) => inWindow(s.saleDate || s.createdAt, pStart, pEnd))
        .reduce((sum, s) => sum + s.finalAmount, 0);

      const label =
        revenueRange === '1A' || revenueRange === '6M'
          ? `${d.getDate()} ${MONTH_SHORT_PT[d.getMonth()]}`
          : `${d.getDate()} ${MONTH_SHORT_PT[d.getMonth()]}`;

      return {
        label,
        subLabel:
          revenueRange === '1M'
            ? `Bloco ${i + 1}`
            : revenueRange === '3M'
              ? `Semana ${i + 1}`
              : `Período ${i + 1}`,
        current: Math.round(currentVal),
        previous: Math.round(previousVal),
      };
    });

    const totalCurrent = filteredData.nonCancelledSales
      .filter((s) => inWindow(s.saleDate || s.createdAt, rangeStart, nowMs))
      .reduce((sum, s) => sum + s.finalAmount, 0);

    const totalPrevious = filteredData.nonCancelledSales
      .filter((s) => inWindow(s.saleDate || s.createdAt, prevStart, rangeStart))
      .reduce((sum, s) => sum + s.finalAmount, 0);

    return { points, totalCurrent, totalPrevious };
  }, [filteredData, revenueRange, nowMs]);

  // Dados de actividade diária / semanal para o gráfico de barras com meta
  const activityAnalytics = useMemo(() => {
    if (!filteredData) return null;
    const isWeek = activityRange === 'week';
    const dayCount = isWeek ? 7 : 30;
    const today = startOfDay(new Date());

    const startDate = new Date(today);
    startDate.setDate(startDate.getDate() - (dayCount - 1));
    const winStart = startDate.getTime();
    const prevWinStart = winStart - dayCount * 86_400_000;

    const getEvents = (startMs: number, endMs: number) => {
      const taskDates =
        activityCategory === 'all' || activityCategory === 'tasks'
          ? filteredData.scopedTasks
              .filter((t) => inWindow(t.completedAt || t.createdAt, startMs, endMs))
              .map((t) => t.completedAt || t.createdAt)
          : [];
      const logDates =
        activityCategory === 'all' || activityCategory === 'interactions'
          ? filteredData.scopedLogs
              .filter((l) => inWindow(l.occurredAt, startMs, endMs))
              .map((l) => l.occurredAt)
          : [];
      const saleDates =
        activityCategory === 'all' || activityCategory === 'sales'
          ? filteredData.nonCancelledSales
              .filter((s) => inWindow(s.saleDate || s.createdAt, startMs, endMs))
              .map((s) => s.saleDate || s.createdAt)
          : [];
      return [...taskDates, ...logDates, ...saleDates];
    };

    const currentEvents = getEvents(winStart, nowMs);
    const prevEvents = getEvents(prevWinStart, winStart);

    const countsByKey = new Map<string, number>();
    for (const raw of currentEvents) {
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) continue;
      const key = toLocalDateKey(d);
      countsByKey.set(key, (countsByKey.get(key) || 0) + 1);
    }

    const bars: ActivityBarPoint[] = [];
    if (isWeek) {
      for (let i = 0; i < 7; i += 1) {
        const d = new Date(startDate);
        d.setDate(d.getDate() + i);
        const key = toLocalDateKey(d);
        const jsDay = d.getDay();
        const ptDayIdx = jsDay === 0 ? 6 : jsDay - 1;
        bars.push({
          label: WEEKDAY_SHORT[ptDayIdx],
          count: countsByKey.get(key) || 0,
        });
      }
    } else {
      // Agrupa 30 dias em 10 barras de 3 dias para leitura limpa
      for (let i = 0; i < 10; i += 1) {
        let sum = 0;
        const dStart = new Date(startDate);
        dStart.setDate(dStart.getDate() + i * 3);
        for (let j = 0; j < 3; j += 1) {
          const d = new Date(dStart);
          d.setDate(d.getDate() + j);
          sum += countsByKey.get(toLocalDateKey(d)) || 0;
        }
        bars.push({
          label: `${dStart.getDate()}/${dStart.getMonth() + 1}`,
          count: sum,
        });
      }
    }

    const maxBar = Math.max(0, ...bars.map((b) => b.count));
    const highlightIdx = maxBar > 0 ? bars.findIndex((b) => b.count === maxBar) : bars.length - 1;
    const finalizedBars = bars.map((b, i) => ({
      ...b,
      isHighlight: i === highlightIdx && maxBar > 0,
    }));

    const avg = bars.length > 0 ? currentEvents.length / bars.length : 0;
    const target = Math.max(1, Math.round(avg * 1.15) || 2);

    return {
      total: currentEvents.length,
      previousTotal: prevEvents.length,
      bars: finalizedBars,
      target,
    };
  }, [filteredData, activityRange, activityCategory, nowMs]);

  // Heatmap dot-matrix (18 semanas de tarefas concluídas)
  const heatmapData = useMemo(() => {
    if (!filteredData) return null;
    const weekCount = 18;
    const today = startOfDay(new Date());
    const jsDay = today.getDay();
    const daysSinceMonday = jsDay === 0 ? 6 : jsDay - 1;
    const currentMonday = new Date(today);
    currentMonday.setDate(today.getDate() - daysSinceMonday);
    const gridStart = new Date(currentMonday);
    gridStart.setDate(currentMonday.getDate() - (weekCount - 1) * 7);

    const counts = new Map<string, number>();
    for (const task of filteredData.scopedTasks) {
      if (task.status !== 'concluida') continue;
      const raw = task.completedAt || task.dueDate || task.createdAt;
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) continue;
      const key = toLocalDateKey(d);
      counts.set(key, (counts.get(key) || 0) + 1);
    }

    const columns: DotHeatmapDay[][] = [];
    const monthMarkers: Array<{ colIndex: number; label: string }> = [];
    let lastMonth = -1;
    let totalInGrid = 0;
    let busiestDay = 0;

    for (let w = 0; w < weekCount; w += 1) {
      const col: DotHeatmapDay[] = [];
      const firstDayOfCol = new Date(gridStart);
      firstDayOfCol.setDate(gridStart.getDate() + w * 7);
      const monthIdx = firstDayOfCol.getMonth();
      if (monthIdx !== lastMonth) {
        monthMarkers.push({ colIndex: w, label: MONTH_SHORT_PT[monthIdx] });
        lastMonth = monthIdx;
      }

      for (let dIdx = 0; dIdx < 7; dIdx += 1) {
        const d = new Date(firstDayOfCol);
        d.setDate(firstDayOfCol.getDate() + dIdx);
        const key = toLocalDateKey(d);
        const count = counts.get(key) || 0;
        totalInGrid += count;
        if (count > busiestDay) busiestDay = count;
        col.push({
          dateKey: key,
          label: d.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' }),
          count,
        });
      }
      columns.push(col);
    }

    // Maior sequência de dias seguidos com tarefas concluídas dentro da janela
    let longestStreak = 0;
    let runningStreak = 0;
    for (let i = 0; i < weekCount * 7; i += 1) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      const key = toLocalDateKey(d);
      if ((counts.get(key) || 0) > 0) {
        runningStreak += 1;
        if (runningStreak > longestStreak) longestStreak = runningStreak;
      } else {
        runningStreak = 0;
      }
    }

    return {
      columns,
      monthMarkers,
      totalInGrid,
      busiestDay,
      longestStreak,
    };
  }, [filteredData]);

  if (!dataset || !filteredData || !revenueAnalytics || !activityAnalytics || !heatmapData) {
    return null;
  }

  const currency = dataset.workspace.currency;
  const {
    periodSales,
    prevPeriodSales,
    periodContacts,
    prevPeriodContacts,
    periodTasks,
    prevPeriodTasks,
  } = filteredData;

  const grossTotal = periodSales.reduce((s, x) => s + (x.grossAmount || x.finalAmount), 0);
  const finalTotal = periodSales.reduce((s, x) => s + x.finalAmount, 0);
  const paidTotal = periodSales.reduce((s, x) => s + x.paidAmount, 0);
  const settledTotal = periodSales
    .filter((s) => s.status === 'pago')
    .reduce((s, x) => s + x.finalAmount, 0);

  const prevFinalTotal = prevPeriodSales.reduce((s, x) => s + x.finalAmount, 0);
  const prevPaidTotal = prevPeriodSales.reduce((s, x) => s + x.paidAmount, 0);

  const collectionPct = finalTotal > 0 ? Math.min(100, Math.round((paidTotal / finalTotal) * 100)) : 0;
  const prevCollectionPct = prevFinalTotal > 0 ? Math.min(100, Math.round((prevPaidTotal / prevFinalTotal) * 100)) : 0;

  const doneTasks = periodTasks.filter((t) => t.status === 'concluida');
  const prevDoneTasks = prevPeriodTasks.filter((t) => t.status === 'concluida');
  const taskCompletionPct = periodTasks.length > 0 ? Math.round((doneTasks.length / periodTasks.length) * 100) : 0;
  const prevTaskCompletionPct = prevPeriodTasks.length > 0 ? Math.round((prevDoneTasks.length / prevPeriodTasks.length) * 100) : 0;

  const avgTicket = periodSales.length > 0 ? finalTotal / periodSales.length : 0;
  const prevAvgTicket = prevPeriodSales.length > 0 ? prevFinalTotal / prevPeriodSales.length : 0;

  const contactsSpark = buildSparklineSeries(periodContacts, currentStartMs, nowMs, 14, (c) => c.createdAt);
  const paidSpark = buildSparklineSeries(periodSales, currentStartMs, nowMs, 14, (s) => s.saleDate || s.createdAt, (s) => s.paidAmount);
  const doneTasksSpark = buildSparklineSeries(doneTasks, currentStartMs, nowMs, 14, (t) => t.completedAt || t.createdAt);

  const billingStages: BillingStage[] = [
    { label: 'Bruto', value: grossTotal, displayValue: formatCompactMoney(grossTotal, currency) },
    { label: 'Facturado', value: finalTotal, displayValue: formatCompactMoney(finalTotal, currency) },
    { label: 'Cobrado', value: paidTotal, displayValue: formatCompactMoney(paidTotal, currency) },
    { label: 'Liquidado', value: settledTotal, displayValue: formatCompactMoney(settledTotal, currency) },
  ];

  // Contagens por estado de tarefa e prioridade de recomendação
  const taskStatusCounts = new Map<string, number>();
  for (const t of periodTasks) {
    taskStatusCounts.set(t.status, (taskStatusCounts.get(t.status) || 0) + 1);
  }

  const recPriorityCounts = new Map<string, number>();
  for (const r of dataset.recommendations) {
    recPriorityCounts.set(r.priority, (recPriorityCounts.get(r.priority) || 0) + 1);
  }
  const highPendingRecs = dataset.recommendations.filter(
    (r) => r.priority === 'alta' && r.status === 'pendente'
  ).length;

  // Tabela de colaboradores respeitando o período seleccionado
  const memberRows = dataset.members
    .filter((m) => selectedMemberId === 'all' || m.id === selectedMemberId)
    .map((m) => {
      const mContacts = periodContacts.filter((c) => c.ownerMemberId === m.id).length;
      const mTasks = periodTasks.filter((t) => t.ownerMemberId === m.id).length;
      const mSales = periodSales
        .filter((s) => s.ownerMemberId === m.id)
        .reduce((acc, x) => acc + x.finalAmount, 0);
      return { member: m, mContacts, mTasks, mSales };
    })
    .sort((a, b) => b.mSales - a.mSales || b.mContacts - a.mContacts);

  const activeFilterCount =
    (selectedMemberId !== 'all' ? 1 : 0) + (saleStatusFilter !== 'all' ? 1 : 0);

  const selectedMemberName =
    selectedMemberId === 'all'
      ? ''
      : dataset.members.find((m) => m.id === selectedMemberId)?.fullName ?? '';

  // Funções de exportação Excel (mantém 100% compatibilidade com o relatório anterior)
  const exportSalesExcel = () => {
    const rows = periodSales.map((s) => {
      const contact = dataset.contacts.find((c) => c.id === s.contactId);
      return {
        Numero: s.saleNumber,
        Cliente: contact?.fullName || '',
        Data: s.saleDate,
        Bruto: s.grossAmount,
        Desconto: s.discountAmount,
        Final: s.finalAmount,
        Pago: s.paidAmount,
        Pendente: Math.max(0, s.finalAmount - s.paidAmount),
        Moeda: s.currency,
        Estado: s.status,
      };
    });
    exportRowsToExcel('sci-relatorio-vendas.xlsx', 'Vendas', rows);
    notify('success', 'Relatório de vendas exportado em Excel.');
    setExportOpen(false);
  };

  const exportContactsExcel = () => {
    const rows = periodContacts.map((c) => {
      const owner = dataset.members.find((m) => m.id === c.ownerMemberId);
      return {
        Nome: c.fullName,
        Email: c.email,
        Telefone: c.phone,
        Sector: c.sector,
        Origem: c.source,
        Responsavel: owner?.fullName || '',
        CriadoEm: c.createdAt,
      };
    });
    exportRowsToExcel('sci-relatorio-contactos.xlsx', 'Contactos', rows);
    notify('success', 'Relatório de contactos exportado em Excel.');
    setExportOpen(false);
  };

  const exportTeamExcel = () => {
    const rows = memberRows.map((row) => ({
      Colaborador: row.member.fullName,
      Perfil: ROLE_LABELS[row.member.role],
      Contactos: row.mContacts,
      Tarefas: row.mTasks,
      Vendas: row.mSales,
      Moeda: currency,
    }));
    exportRowsToExcel('sci-relatorio-equipa.xlsx', 'Equipa', rows);
    notify('success', 'Relatório de equipa exportado em Excel.');
    setExportOpen(false);
  };

  const revenueDelta = computeDelta(revenueAnalytics.totalCurrent, revenueAnalytics.totalPrevious);
  const activityDelta = computeDelta(activityAnalytics.total, activityAnalytics.previousTotal);
  const avgTicketDelta = computeDelta(avgTicket, prevAvgTicket);
  const avgTicketDeltaText =
    avgTicketDelta.pct === null || avgTicketDelta.direction === 'flat'
      ? avgTicketDelta.label
      : `${avgTicketDelta.direction === 'down' ? '-' : '+'}${avgTicketDelta.label}`;

  return (
    <div className="space-y-6 pb-8">
      {/* Cabeçalho principal estilo Analytics */}
      <header className="space-y-4">
        <div>
          <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight text-[#111827] sm:text-[32px]">
            Relatórios
          </h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Receita, cobrança e desempenho comercial em{' '}
            <span className="font-medium text-[#374151] tabular-nums">{dataset.contacts.length}</span>{' '}
            contactos · {PERIOD_LABELS[period]}
          </p>
        </div>

        {/* Barra de controlos: período, filtro e exportar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented control: Trimestre / Mês / Semana */}
            <div
              role="group"
              aria-label="Período do relatório"
              className="inline-flex items-center rounded-xl bg-[#F1F2F5] p-1"
            >
              {(
                [
                  { id: 'quarter', label: 'Trimestre' },
                  { id: 'month', label: 'Mês' },
                  { id: 'week', label: 'Semana' },
                ] as const
              ).map((opt) => {
                const active = period === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectPeriod(opt.id)}
                    aria-pressed={active}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
                      active
                        ? 'bg-white font-semibold text-[#111827] shadow-[0_1px_3px_rgba(17,24,39,0.08)]'
                        : 'text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Botão Filtro com popover */}
            <div className="relative" ref={filterRef}>
              <button
                type="button"
                onClick={() => setFilterOpen((v) => !v)}
                aria-expanded={filterOpen}
                aria-haspopup="dialog"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeFilterCount > 0
                    ? 'border-[#F96326]/40 bg-[#FFF8F5] text-[#EA580C]'
                    : 'border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F9FAFB]'
                }`}
              >
                <Filter className="h-3.5 w-3.5" />
                Filtro
                {activeFilterCount > 0 && (
                  <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EA580C] px-1 text-[10px] font-bold text-white tabular-nums">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {filterOpen && (
                <div
                  role="dialog"
                  aria-label="Filtros do relatório"
                  className="absolute left-0 top-full z-30 mt-2 w-72 rounded-2xl border border-[#ECEEF2] bg-white p-4 shadow-[0_12px_32px_rgba(17,24,39,0.10)]"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#111827]">Filtrar relatórios</span>
                    {activeFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMemberId('all');
                          setSaleStatusFilter('all');
                        }}
                        className="text-[11px] font-semibold text-[#EA580C] hover:underline"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="report-member-filter" className="mb-1 block text-[11px] font-medium text-[#6B7280]">
                        Colaborador
                      </label>
                      <select
                        id="report-member-filter"
                        value={selectedMemberId}
                        onChange={(e) => setSelectedMemberId(e.target.value)}
                        className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#111827] focus:outline-none"
                      >
                        <option value="all">Todos os colaboradores</option>
                        {dataset.members.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.fullName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="report-sale-status-filter" className="mb-1 block text-[11px] font-medium text-[#6B7280]">
                        Estado das vendas
                      </label>
                      <select
                        id="report-sale-status-filter"
                        value={saleStatusFilter}
                        onChange={(e) => setSaleStatusFilter(e.target.value as SaleStatusFilter)}
                        className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#111827] focus:outline-none"
                      >
                        <option value="all">Todas (excepto canceladas)</option>
                        <option value="pago">Pagas</option>
                        <option value="parcial">Parciais</option>
                        <option value="pendente">Pendentes</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Chips discretos para filtros activos */}
            {selectedMemberName && (
              <button
                type="button"
                onClick={() => setSelectedMemberId('all')}
                className="inline-flex items-center gap-1 rounded-full bg-[#F3F4F6] px-2.5 py-1 text-[11px] font-medium text-[#374151] hover:bg-[#E5E7EB]"
              >
                {selectedMemberName}
                <X className="h-3 w-3" />
              </button>
            )}
            {saleStatusFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSaleStatusFilter('all')}
                className="inline-flex items-center gap-1 rounded-full bg-[#F3F4F6] px-2.5 py-1 text-[11px] font-medium capitalize text-[#374151] hover:bg-[#E5E7EB]"
              >
                Vendas: {saleStatusFilter}
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Botão escuro Exportar com menu */}
          <div className="relative" ref={exportRef}>
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              aria-expanded={exportOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-2 rounded-xl bg-[#111827] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1F2937] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar
              <ChevronDown className="h-3.5 w-3.5 opacity-75" />
            </button>
            {exportOpen && (
              <div
                role="menu"
                aria-label="Opções de exportação"
                className="absolute right-0 top-full z-30 mt-2 w-52 rounded-xl border border-[#ECEEF2] bg-white p-1.5 shadow-[0_12px_32px_rgba(17,24,39,0.10)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={exportSalesExcel}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-[#111827] hover:bg-[#F3F4F6]"
                >
                  <span>Excel Vendas</span>
                  <span className="text-[10px] text-[#9CA3AF] tabular-nums">{periodSales.length}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={exportContactsExcel}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-[#111827] hover:bg-[#F3F4F6]"
                >
                  <span>Excel Contactos</span>
                  <span className="text-[10px] text-[#9CA3AF] tabular-nums">{periodContacts.length}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={exportTeamExcel}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-[#111827] hover:bg-[#F3F4F6]"
                >
                  <span>Excel Equipa</span>
                  <span className="text-[10px] text-[#9CA3AF] tabular-nums">{memberRows.length}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Linha 1: 3 KPI Sparkline Cards */}
      <section aria-label="Indicadores principais" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <SparklineKpiCard
          label="Contactos no período"
          value={periodContacts.length.toLocaleString('pt-PT')}
          unit="reg."
          delta={computeDelta(periodContacts.length, prevPeriodContacts.length)}
          series={contactsSpark}
        />
        <SparklineKpiCard
          label="Taxa de cobrança"
          value={String(collectionPct)}
          unit="%"
          delta={computePointDelta(collectionPct, prevCollectionPct)}
          series={paidSpark}
        />
        <SparklineKpiCard
          label="Tarefas concluídas"
          value={doneTasks.length.toLocaleString('pt-PT')}
          unit={`de ${periodTasks.length}`}
          delta={computeDelta(doneTasks.length, prevDoneTasks.length)}
          series={doneTasksSpark}
        />
      </section>

      {/* Secção 2: Receita + Fluxo de facturação */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="text-[15px] font-bold text-[#111827]">Receita</h2>
            <span className="text-xs text-[#9CA3AF]">
              {PERIOD_LABELS[period]} · comparado com {PERIOD_PREV_LABELS[period]}
            </span>
          </div>
          {can('sales.view') && (
            <button
              type="button"
              onClick={() => setActiveModule('sales')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] transition-colors hover:text-[#111827]"
            >
              Ver vendas
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* Card grande: Receita comparativa */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#ECEEF2] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] xl:col-span-8">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-[13px] font-semibold text-[#111827]">Receita</h3>
                <div className="flex items-center gap-2">
                  <div
                    role="group"
                    aria-label="Intervalo de comparação da receita"
                    className="inline-flex items-center rounded-lg bg-[#F3F4F6] p-0.5"
                  >
                    {(['1M', '3M', '6M', '1A'] as const).map((r) => {
                      const active = revenueRange === r;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRevenueRange(r)}
                          aria-pressed={active}
                          className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-all ${
                            active
                              ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]'
                              : 'text-[#6B7280] hover:text-[#111827]'
                          }`}
                        >
                          {r}
                        </button>
                      );
                    })}
                  </div>
                  {can('sales.view') && (
                    <button
                      type="button"
                      onClick={() => setActiveModule('sales')}
                      aria-label="Abrir módulo de vendas"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#ECEEF2] text-[#6B7280] transition-colors hover:bg-[#F9FAFB] hover:text-[#111827]"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-baseline justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-[30px] font-bold leading-none tracking-tight text-[#111827] tabular-nums sm:text-[34px]">
                    {formatCurrency(revenueAnalytics.totalCurrent, currency)}
                  </span>
                  <DeltaBadge delta={revenueDelta} tone="orange" />
                  <span className="text-xs text-[#9CA3AF] tabular-nums">
                    vs {formatCurrency(revenueAnalytics.totalPrevious, currency)} período anterior
                  </span>
                </div>

                <div className="flex items-center gap-4 text-[11px] font-medium text-[#6B7280]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-[2px] w-3 rounded-full bg-[#EA580C]" />
                    Período actual
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0 w-3 border-t-[1.5px] border-dashed border-[#9CA3AF]" />
                    Período anterior
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4">
              <RevenueComparisonChart
                data={revenueAnalytics.points}
                formatValue={(v) => formatCompactMoney(v, currency)}
              />
            </div>
          </div>

          {/* Card lateral: Fluxo de facturação */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#ECEEF2] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] xl:col-span-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[13px] font-semibold text-[#111827]">Fluxo de facturação</h3>
                <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                  Bruto a liquidado · {PERIOD_LABELS[period]}
                </p>
              </div>
              <span className="shrink-0 rounded-md bg-[#FFF1EB] px-2 py-0.5 text-[11px] font-semibold text-[#EA580C] tabular-nums">
                {collectionPct}% cobrado
              </span>
            </div>

            <div className="mt-3 flex-1 flex items-center">
              <BillingFlowChart stages={billingStages} />
            </div>
          </div>
        </div>
      </section>

      {/* Secção 3: Equipa & execução */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="text-[15px] font-bold text-[#111827]">Equipa & execução</h2>
            <span className="text-xs text-[#9CA3AF] tabular-nums">
              {dataset.members.filter((m) => m.status === 'ativo').length} colaboradores activos ·{' '}
              {periodTasks.length} tarefas no período
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule(can('team.view_results') ? 'team' : 'tasks')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] transition-colors hover:text-[#111827]"
          >
            Ver tudo
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Card 1: Actividade (barras + linha de meta) */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#ECEEF2] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[13px] font-semibold text-[#111827]">Actividade comercial</h3>
                <div
                  role="group"
                  aria-label="Janela de actividade"
                  className="inline-flex items-center rounded-lg bg-[#F3F4F6] p-0.5"
                >
                  {(
                    [
                      { id: 'week', label: 'Semana' },
                      { id: 'month', label: 'Mês' },
                    ] as const
                  ).map((opt) => {
                    const active = activityRange === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setActivityRange(opt.id)}
                        aria-pressed={active}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-all ${
                          active
                            ? 'bg-white font-semibold text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]'
                            : 'text-[#6B7280] hover:text-[#111827]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[26px] font-bold leading-none tracking-tight text-[#111827] tabular-nums">
                    {activityAnalytics.total}
                  </span>
                  <DeltaBadge delta={activityDelta} />
                </div>
                <span className="text-[11px] text-[#9CA3AF]">
                  {activityRange === 'week' ? 'últimos 7 dias' : 'últimos 30 dias'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'tasks', label: 'Tarefas' },
                    { id: 'interactions', label: 'Interacções' },
                    { id: 'sales', label: 'Vendas' },
                  ] as const
                ).map((cat) => {
                  const active = activityCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActivityCategory(cat.id)}
                      aria-pressed={active}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#FFF1EB] text-[#EA580C]'
                          : 'bg-[#F3F4F6] text-[#6B7280] hover:text-[#111827]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-3">
              <ActivityTargetBarChart
                data={activityAnalytics.bars}
                target={activityAnalytics.target}
              />
            </div>
          </div>

          {/* Card 2: Tarefas concluídas (dot-matrix heatmap) */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#ECEEF2] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[13px] font-semibold text-[#111827]">Tarefas concluídas</h3>
                <span className="text-[11px] text-[#9CA3AF]">Últimas 18 semanas</span>
              </div>

              <div className="flex items-end justify-between gap-3">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[26px] font-bold leading-none tracking-tight text-[#111827] tabular-nums">
                    {heatmapData.totalInGrid.toLocaleString('pt-PT')}
                  </span>
                  <span className="text-xs font-medium text-[#9CA3AF]">tarefas</span>
                </div>
                <div className="flex items-center gap-4 text-right">
                  <div>
                    <p className="text-[10px] font-medium text-[#9CA3AF]">Dia pico</p>
                    <p className="text-xs font-bold text-[#111827] tabular-nums">{heatmapData.busiestDay}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium text-[#9CA3AF]">Sequência</p>
                    <p className="text-xs font-bold text-[#111827] tabular-nums">{heatmapData.longestStreak}d</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4">
              <DotMatrixHeatmap
                columns={heatmapData.columns}
                monthMarkers={heatmapData.monthMarkers}
              />
            </div>
          </div>

          {/* Card 3: Saúde comercial (tabela com abas sublinhadas) */}
          <div className="flex flex-col rounded-2xl border border-[#ECEEF2] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold text-[#111827]">Saúde comercial</h3>
            </div>

            {/* Abas com linha inferior activa */}
            <div
              role="tablist"
              aria-label="Vistas de saúde comercial"
              className="mt-2.5 flex items-center gap-4 border-b border-[#ECEEF2]"
            >
              {(
                [
                  { id: 'geral', label: 'Geral' },
                  { id: 'equipa', label: 'Equipa' },
                  { id: 'tarefas', label: 'Tarefas' },
                ] as const
              ).map((tab) => {
                const active = healthTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setHealthTab(tab.id)}
                    className={`-mb-px border-b-2 pb-2 text-[12px] font-semibold transition-colors ${
                      active
                        ? 'border-[#111827] text-[#111827]'
                        : 'border-transparent text-[#9CA3AF] hover:text-[#374151]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Conteúdo da aba activa */}
            <div className="mt-3 flex-1 overflow-x-auto">
              {healthTab === 'geral' && (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-[10.5px] font-medium text-[#9CA3AF]">
                      <th className="pb-2 font-medium">Métrica</th>
                      <th className="pb-2 text-right font-medium">Actual</th>
                      <th className="pb-2 text-right font-medium">vs ant.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    <tr>
                      <td className="py-2.5 pr-2">
                        <p className="font-semibold text-[#111827]">Taxa de cobrança</p>
                        <p className="text-[10.5px] text-[#9CA3AF] tabular-nums">
                          {formatCompactMoney(paidTotal, currency)} recebidos
                        </p>
                      </td>
                      <td className="py-2.5 text-right font-bold text-[#111827] tabular-nums">
                        {collectionPct}%
                      </td>
                      <td className="py-2.5 text-right">
                        <span className="text-[11px] font-medium text-[#6B7280] tabular-nums">
                          {collectionPct - prevCollectionPct >= 0 ? '+' : ''}
                          {collectionPct - prevCollectionPct} pts
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-2">
                        <p className="font-semibold text-[#111827]">Conclusão de tarefas</p>
                        <p className="text-[10.5px] text-[#9CA3AF] tabular-nums">
                          {doneTasks.length} de {periodTasks.length} tarefas
                        </p>
                      </td>
                      <td className="py-2.5 text-right font-bold text-[#111827] tabular-nums">
                        {taskCompletionPct}%
                      </td>
                      <td className="py-2.5 text-right">
                        <span className="text-[11px] font-medium text-[#6B7280] tabular-nums">
                          {taskCompletionPct - prevTaskCompletionPct >= 0 ? '+' : ''}
                          {taskCompletionPct - prevTaskCompletionPct} pts
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-2">
                        <p className="font-semibold text-[#111827]">Ticket médio</p>
                        <p className="text-[10.5px] text-[#9CA3AF] tabular-nums">
                          {periodSales.length} {periodSales.length === 1 ? 'venda' : 'vendas'} no período
                        </p>
                      </td>
                      <td className="py-2.5 text-right font-bold text-[#111827] tabular-nums whitespace-nowrap">
                        {formatCompactMoney(avgTicket, currency)}
                      </td>
                      <td className="py-2.5 text-right">
                        <span className="text-[11px] font-medium text-[#6B7280] tabular-nums">
                          {avgTicketDeltaText}
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-2">
                        <p className="font-semibold text-[#111827]">Recomendações altas</p>
                        <p className="text-[10.5px] text-[#9CA3AF]">Prioridade alta pendente</p>
                      </td>
                      <td className="py-2.5 text-right font-bold text-[#111827] tabular-nums">
                        {highPendingRecs}
                      </td>
                      <td className="py-2.5 text-right">
                        <span
                          className={`text-[11px] font-semibold ${
                            highPendingRecs > 0 ? 'text-[#EA580C]' : 'text-[#0F9D58]'
                          }`}
                        >
                          {highPendingRecs > 0 ? 'Atenção' : 'Em dia'}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}

              {healthTab === 'equipa' && (
                <div className="max-h-[212px] overflow-y-auto pr-1">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-[10.5px] font-medium text-[#9CA3AF]">
                        <th className="pb-2 font-medium">Colaborador</th>
                        <th className="pb-2 text-right font-medium">Cont.</th>
                        <th className="pb-2 text-right font-medium">Tar.</th>
                        <th className="pb-2 text-right font-medium">Vendas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3F4F6]">
                      {memberRows.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-[#9CA3AF]">
                            Sem colaboradores para mostrar.
                          </td>
                        </tr>
                      ) : (
                        memberRows.map(({ member, mContacts, mTasks, mSales }) => (
                          <tr key={member.id}>
                            <td className="py-2.5 pr-2">
                              <p className="truncate font-semibold text-[#111827]">{member.fullName}</p>
                              <p className="truncate text-[10.5px] text-[#9CA3AF]">
                                {ROLE_LABELS[member.role]}
                              </p>
                            </td>
                            <td className="py-2.5 text-right text-[#4B5563] tabular-nums">{mContacts}</td>
                            <td className="py-2.5 text-right text-[#4B5563] tabular-nums">{mTasks}</td>
                            <td className="py-2.5 text-right font-bold text-[#111827] tabular-nums whitespace-nowrap">
                              {formatCompactMoney(mSales, currency)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {healthTab === 'tarefas' && (
                <div className="space-y-3">
                  {taskStatusCounts.size === 0 ? (
                    <p className="py-4 text-center text-xs text-[#9CA3AF]">
                      Sem tarefas criadas no período seleccionado.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#F3F4F6]">
                      {Array.from(taskStatusCounts.entries()).map(([status, count]) => (
                        <div key={status} className="flex items-center justify-between py-2 text-xs">
                          <span className="font-medium text-[#374151]">
                            {TASK_STATUS_LABELS[status] || status}
                          </span>
                          <span className="font-bold text-[#111827] tabular-nums">{count}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="border-t border-[#ECEEF2] pt-2.5">
                    <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-[#9CA3AF]">
                      Recomendações por prioridade
                    </p>
                    {recPriorityCounts.size === 0 ? (
                      <p className="text-xs text-[#9CA3AF]">Sem recomendações activas.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {Array.from(recPriorityCounts.entries()).map(([priority, count]) => (
                          <div key={priority} className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[#4B5563]">
                              {REC_PRIORITY_LABELS[priority] || priority}
                            </span>
                            <span className="font-semibold text-[#EA580C] tabular-nums">{count}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
