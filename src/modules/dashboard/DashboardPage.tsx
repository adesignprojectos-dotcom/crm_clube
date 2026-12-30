import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowRight,
  Banknote,
  ChevronDown,
  ClipboardList,
  Percent,
  RefreshCw,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCompactCurrency, formatCurrency, formatDatePT } from '../../lib/formatters';
import {
  ActivityHeatmap,
  ChannelDonut,
  ChartCard,
  DeltaPill,
  EmptyChart,
  FunnelBars,
  LeadStatusGauge,
  MiniRing,
  OpportunitySummaryChart,
  PaymentTracker,
  RecentLeadsList,
  Sparkline,
  StackedBreakdown,
  percentDelta,
  type GaugeSegment,
  type PaymentRow,
  type RecentLeadItem,
  type StackItem,
} from './DashboardCharts';
import {
  analyzePartnerNetwork,
  computeContextualDashboardStats,
  computeGoalProgress,
  generateRecommendations,
  GOAL_METRIC_LABELS,
} from '../intelligence/engine';
import { ROLE_LABELS } from '../../lib/rbac';
import { GhostButton, PrimaryButton } from '../../components/ui/Primitives';
import { RecommendationDetailModal } from '../intelligence/RecommendationDetailModal';
import { MobileDashboard, type HeroStat, type KpiTile, type StripTile } from './MobileDashboard';
import type { AppModuleId, IntelligenceRecommendation, RoleType } from '../../types/crm';
import { useIsDesktop } from '../../hooks/useIsMobile';

type PeriodFilter = '7d' | '30d' | '90d' | 'all';
type RoleView = 'administrador' | 'coordenador_parceiros' | 'vendedor';

const CHANNEL_COLORS = ['#F96326', '#172B4D', '#F59E0B', '#0F9D58', '#7C3AED', '#38BDF8'];

interface TimeBucket {
  label: string;
  start: number;
  end: number;
}

function startOfDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function dayLabel(d: Date): string {
  return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' });
}

/** Baldes temporais alinhados ao período: diário (7/30d), semanal (90d), mensal (tudo). */
function buildTimeBuckets(days: number | null): TimeBucket[] {
  const today = startOfDay(new Date());
  if (days === 90) {
    return Array.from({ length: 13 }, (_, i) => {
      const start = new Date(today);
      start.setDate(start.getDate() - (12 - i) * 7);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      return { label: dayLabel(start), start: start.getTime(), end: end.getTime() };
    });
  }
  if (days !== null) {
    return Array.from({ length: days }, (_, i) => {
      const start = new Date(today);
      start.setDate(start.getDate() - (days - 1 - i));
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      return { label: dayLabel(start), start: start.getTime(), end: end.getTime() };
    });
  }
  return Array.from({ length: 12 }, (_, i) => {
    const start = new Date(today.getFullYear(), today.getMonth() - (11 - i), 1);
    const end = new Date(start);
    end.setMonth(end.getMonth() + 1);
    return {
      label: start.toLocaleDateString('pt-PT', { month: 'short' }).replace('.', ''),
      start: start.getTime(),
      end: end.getTime(),
    };
  });
}

function bucketIndex(dateStr: string | undefined | null, buckets: TimeBucket[]): number {
  if (!dateStr) return -1;
  const t = new Date(dateStr).getTime();
  if (Number.isNaN(t)) return -1;
  return buckets.findIndex((b) => t >= b.start && t < b.end);
}

function bucketedValues<T>(
  items: T[],
  buckets: TimeBucket[],
  getDate: (item: T) => string | undefined | null,
  getValue: (item: T) => number
): number[] {
  const out = buckets.map(() => 0);
  for (const item of items) {
    const idx = bucketIndex(getDate(item), buckets);
    if (idx >= 0) out[idx] += getValue(item);
  }
  return out;
}

const TASK_STATUS_LABELS: Record<string, string> = {
  pendente: 'Pendente',
  em_andamento: 'Em curso',
  atrasada: 'Atrasada',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
};

const TASK_STATUS_BADGES: Record<string, string> = {
  pendente: 'bg-[#FEF3C7] text-[#92400E]',
  em_andamento: 'bg-[#DBEAFE] text-[#1D4ED8]',
  atrasada: 'bg-[#FDECEC] text-[#C81E1E]',
  concluida: 'bg-[#E6F7EE] text-[#0F7A43]',
  cancelada: 'bg-[#F1F3F6] text-[#5E6C84]',
};

const TASK_GAUGE_GROUPS: Array<{ label: string; statuses: string[]; color: string }> = [
  { label: 'Pendentes', statuses: ['pendente'], color: '#F59E0B' },
  { label: 'Em curso', statuses: ['em_andamento'], color: '#F96326' },
  { label: 'Atrasadas', statuses: ['atrasada'], color: '#DC2626' },
  { label: 'Concluídas', statuses: ['concluida'], color: '#0F9D58' },
  { label: 'Canceladas', statuses: ['cancelada'], color: '#94A3B8' },
];

const SALE_STATUS_LABELS: Record<string, string> = {
  pago: 'Pago',
  parcial: 'Parcial',
  pendente: 'Pendente',
  cancelada: 'Cancelada',
};

const SALE_STATUS_BADGES: Record<string, string> = {
  pago: 'bg-[#E6F7EE] text-[#0F7A43]',
  parcial: 'bg-[#FEF3C7] text-[#92400E]',
  pendente: 'bg-[#FDECEC] text-[#C81E1E]',
  cancelada: 'bg-[#F1F3F6] text-[#5E6C84]',
};

function defaultRoleViewFor(role?: RoleType): RoleView {
  if (role === 'coordenador_parceiros') return 'coordenador_parceiros';
  if (role === 'vendedor' || role === 'assistente') return 'vendedor';
  return 'administrador';
}

const ROLE_VIEW_OPTIONS: ReadonlyArray<{ id: RoleView; label: string }> = [
  { id: 'administrador', label: 'Visão Administrador' },
  { id: 'coordenador_parceiros', label: 'Visão Coordenador de Parceiros' },
  { id: 'vendedor', label: 'Visão Vendedor' },
];

function inPeriod(dateStr: string, days: number | null, offsetDays = 0): boolean {
  if (!days) return true;
  const d = new Date(dateStr).getTime();
  if (Number.isNaN(d)) return false;
  const now = Date.now();
  const end = now - offsetDays * 86400000;
  const start = end - days * 86400000;
  return d >= start && d <= end;
}

export function DashboardPage() {
  const { dataset, setActiveModule, setSelectedContactId, runIntelligenceRefresh, resolveRecommendation, can } =
    useCRM();
  const [period, setPeriod] = useState<PeriodFilter>('30d');
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [roleViewMenuOpen, setRoleViewMenuOpen] = useState(false);
  const [selectedRec, setSelectedRec] = useState<(IntelligenceRecommendation & { isLivePreview: boolean }) | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [roleViewOverride, setRoleViewOverride] = useState<RoleView | null>(null);

  const isDesktop = useIsDesktop();
  const roleViewMenuRef = useRef<HTMLDivElement | null>(null);
  const periodMenuRef = useRef<HTMLDivElement | null>(null);

  // Fecho por toque/clique fora — em touch não existe mouseleave.
  useEffect(() => {
    if (!roleViewMenuOpen && !periodMenuOpen) return;
    const onOutsidePointer = (event: Event) => {
      const target = event.target as Node;
      if (roleViewMenuOpen && roleViewMenuRef.current && !roleViewMenuRef.current.contains(target)) {
        setRoleViewMenuOpen(false);
      }
      if (periodMenuOpen && periodMenuRef.current && !periodMenuRef.current.contains(target)) {
        setPeriodMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsidePointer);
    document.addEventListener('touchstart', onOutsidePointer);
    return () => {
      document.removeEventListener('mousedown', onOutsidePointer);
      document.removeEventListener('touchstart', onOutsidePointer);
    };
  }, [roleViewMenuOpen, periodMenuOpen]);

  const roleView: RoleView = roleViewOverride ?? defaultRoleViewFor(dataset?.currentMember.role);
  const canSwitchRoleView =
    dataset?.currentMember.role === 'administrador' ||
    dataset?.currentMember.role === 'coordenador_comercial' ||
    dataset?.currentMember.role === 'gestor_comercial' ||
    dataset?.currentMember.role === 'gestor_equipa' ||
    dataset?.currentMember.role === 'coordenador_parceiros';

  const days = period === '7d' ? 7 : period === '30d' ? 30 : period === '90d' ? 90 : null;
  const currency = dataset?.workspace.currency || 'AOA';

  /** Dataset com escopo da visão seleccionada: KPIs e gráficos reflectem o perfil activo. */
  const viewDataset = useMemo(() => {
    if (!dataset || roleView === 'administrador') return dataset;
    const memberId = dataset.currentMember.id;

    if (roleView === 'vendedor') {
      const contacts = dataset.contacts.filter((c) => c.ownerMemberId === memberId);
      const contactIds = new Set(contacts.map((c) => c.id));
      const sales = dataset.sales.filter((s) => s.ownerMemberId === memberId);
      const tasks = dataset.tasks.filter((t) => t.ownerMemberId === memberId);
      const communicationLogs = dataset.communicationLogs.filter(
        (log) => log.contactId != null && contactIds.has(log.contactId)
      );
      return { ...dataset, contacts, sales, tasks, communicationLogs };
    }

    // coordenador_parceiros: apenas a rede de parceiros e negócios originados por indicações
    const partnerContactIds = new Set(
      dataset.contactRelationships
        .filter((r) => r.relationshipType === 'parceiro' || r.relationshipType === 'potencial_parceiro')
        .map((r) => r.contactId)
    );
    const referralSaleIds = new Set(
      dataset.referrals.map((r) => r.saleId).filter((x): x is string => Boolean(x))
    );
    const sales = dataset.sales.filter((s) => Boolean(s.referredByContactId) || referralSaleIds.has(s.id));
    const contactIds = new Set<string>(partnerContactIds);
    for (const s of sales) contactIds.add(s.contactId);
    for (const r of dataset.referrals) contactIds.add(r.clientContactId);
    const contacts = dataset.contacts.filter((c) => contactIds.has(c.id));
    const tasks = dataset.tasks.filter((t) => t.contactId != null && contactIds.has(t.contactId));
    const communicationLogs = dataset.communicationLogs.filter(
      (log) => log.contactId != null && contactIds.has(log.contactId)
    );
    return { ...dataset, contacts, sales, tasks, communicationLogs };
  }, [dataset, roleView]);

  const metrics = useMemo(() => {
    if (!viewDataset) return null;
    const dataset = viewDataset;

    const contacts = dataset.contacts.filter((c) => !c.archived && inPeriod(c.createdAt, days));
    const prevContacts = days ? dataset.contacts.filter((c) => !c.archived && inPeriod(c.createdAt, days, days)) : [];

    const periodReferrals = dataset.referrals.filter((r) => inPeriod(r.referralDate, days));
    const prevReferrals = days ? dataset.referrals.filter((r) => inPeriod(r.referralDate, days, days)) : [];
    const openReferrals = dataset.referrals.filter(
      (r) => r.stageStatus !== 'concretizada' && r.stageStatus !== 'perdida'
    );

    const periodTasks = dataset.tasks.filter((t) => inPeriod(t.createdAt, days));
    const pendingTasks = dataset.tasks.filter(
      (t) => t.status === 'pendente' || t.status === 'em_andamento' || t.status === 'atrasada'
    );
    const doneTasks = periodTasks.filter((t) => t.status === 'concluida');

    const periodSales = dataset.sales.filter((s) => s.status !== 'cancelada' && inPeriod(s.saleDate, days));
    const prevSales = days
      ? dataset.sales.filter((s) => s.status !== 'cancelada' && inPeriod(s.saleDate, days, days))
      : [];

    const partnerRels = dataset.contactRelationships.filter((r) => r.relationshipType === 'parceiro');
    const activePartners = partnerRels.filter((r) => r.status === 'activo').length;

    const totalSold = periodSales.reduce((s, x) => s + (Number(x.finalAmount) || 0), 0);
    const prevSold = prevSales.reduce((s, x) => s + (Number(x.finalAmount) || 0), 0);

    const convertedReferrals = periodReferrals.filter((r) => Boolean(r.saleId)).length;
    const conversionRate =
      periodReferrals.length > 0 ? Math.round((convertedReferrals / periodReferrals.length) * 100) : null;
    const prevConverted = prevReferrals.filter((r) => Boolean(r.saleId)).length;
    const prevConversionRate =
      prevReferrals.length > 0 ? Math.round((prevConverted / prevReferrals.length) * 100) : null;

    return {
      totalContacts: contacts.length,
      prevContacts: prevContacts.length,
      referralsCreated: periodReferrals.length,
      prevReferralsCreated: prevReferrals.length,
      openReferrals: openReferrals.length,
      pendingTasks: pendingTasks.length,
      doneTasks: doneTasks.length,
      salesCount: periodSales.length,
      prevSalesCount: prevSales.length,
      totalSold,
      prevSold,
      activePartners,
      conversionRate,
      prevConversionRate,
      convertedReferrals,
      pendingRecommendations: dataset.recommendations.filter((r) => r.status === 'pendente').length,
    };
  }, [viewDataset, days]);

  const chartsData = useMemo(() => {
    const empty = {
      opportunityTimeline: [] as Array<{ label: string; vendido: number; perdido: number }>,
      timelineSold: 0,
      timelineLost: 0,
      funnel: [] as Array<{ label: string; total: number }>,
      activity: [] as Array<{ canal: string; total: number; color: string }>,
      taskPriority: [] as Array<{ nome: string; total: number }>,
      stageBreakdown: [] as StackItem[],
      pipelineTotalValue: 0,
      pipelineOpenCount: 0,
      sparks: { contacts: [] as number[], referrals: [] as number[], tasks: [] as number[], revenue: [] as number[], wins: [] as number[] },
      heatmap: [] as number[][],
      heatmapTotal: 0,
      taskGauge: [] as GaugeSegment[],
      recentContacts: [] as RecentLeadItem[],
      recentSales: [] as PaymentRow[],
    };
    if (!viewDataset) return empty;
    const dataset = viewDataset;

    // Baldes temporais do período (diário/semanal/mensal) com zeros preenchidos
    const buckets = buildTimeBuckets(days);
    const activeSales = dataset.sales.filter((s) => s.status !== 'cancelada');
    const cancelledSales = dataset.sales.filter((s) => s.status === 'cancelada');

    const revenueSeries = bucketedValues(activeSales, buckets, (s) => s.saleDate || s.createdAt, (s) => Number(s.finalAmount) || 0);
    const cancelledSeries = bucketedValues(cancelledSales, buckets, (s) => s.saleDate || s.createdAt, (s) => Number(s.finalAmount) || 0);
    const opportunityTimeline = buckets.map((b, i) => ({ label: b.label, vendido: revenueSeries[i], perdido: cancelledSeries[i] }));

    const sparks = {
      contacts: bucketedValues(dataset.contacts.filter((c) => !c.archived), buckets, (c) => c.createdAt, () => 1),
      referrals: bucketedValues(dataset.referrals, buckets, (r) => r.createdAt, () => 1),
      tasks: bucketedValues(dataset.tasks, buckets, (t) => t.createdAt, () => 1),
      revenue: revenueSeries,
      wins: bucketedValues(activeSales, buckets, (s) => s.saleDate || s.createdAt, () => 1),
    };

    // Funil do Clube de Parceiros (respeitando o período seleccionado)
    const funnel = [
      { label: 'Contactos', total: dataset.contacts.filter((c) => !c.archived && inPeriod(c.createdAt, days)).length },
      {
        label: 'Relacionamentos',
        total: dataset.contactRelationships.filter((r) => inPeriod(r.createdAt, days)).length,
      },
      {
        label: 'Parceiros activos',
        total: dataset.contactRelationships.filter(
          (r) => r.relationshipType === 'parceiro' && r.status === 'activo' && inPeriod(r.createdAt, days)
        ).length,
      },
      { label: 'Indicações', total: dataset.referrals.filter((r) => inPeriod(r.referralDate, days)).length },
      {
        label: 'Vendas',
        total: dataset.sales.filter((s) => s.status !== 'cancelada' && inPeriod(s.saleDate || s.createdAt, days)).length,
      },
    ];

    // Actividade comercial por canal (donut)
    const channelMap = new Map<string, number>();
    for (const log of dataset.communicationLogs) {
      if (!inPeriod(log.occurredAt, days)) continue;
      channelMap.set(log.channel, (channelMap.get(log.channel) ?? 0) + 1);
    }
    const activity = Array.from(channelMap.entries()).map(([canal, total], idx) => ({
      canal,
      total,
      color: CHANNEL_COLORS[idx % CHANNEL_COLORS.length],
    }));

    // Heatmap: faixas de 4h × dia da semana (Seg=0) a partir dos logs
    const heatmap = Array.from({ length: 6 }, () => Array.from({ length: 7 }, () => 0));
    let heatmapTotal = 0;
    for (const log of dataset.communicationLogs) {
      if (!inPeriod(log.occurredAt, days)) continue;
      const d = new Date(log.occurredAt);
      if (Number.isNaN(d.getTime())) continue;
      const row = Math.floor(d.getHours() / 4);
      const col = (d.getDay() + 6) % 7;
      heatmap[row][col] += 1;
      heatmapTotal += 1;
    }

    // Gauge de tarefas por estado (período)
    const periodTasks = dataset.tasks.filter((t) => inPeriod(t.createdAt, days));
    const taskGauge: GaugeSegment[] = TASK_GAUGE_GROUPS.map((g) => ({
      label: g.label,
      color: g.color,
      value: periodTasks.filter((t) => g.statuses.includes(t.status)).length,
    }));
    const covered = new Set(TASK_GAUGE_GROUPS.flatMap((g) => g.statuses));
    const otherTasks = periodTasks.filter((t) => !covered.has(t.status)).length;
    if (otherTasks > 0) taskGauge.push({ label: 'Outros estados', value: otherTasks, color: '#38BDF8' });

    // Tarefas por prioridade (barras)
    const priorityOrder: Array<{ key: string; nome: string }> = [
      { key: 'urgente', nome: 'Urgente' },
      { key: 'alta', nome: 'Alta' },
      { key: 'media', nome: 'Média' },
      { key: 'baixa', nome: 'Baixa' },
    ];
    const taskPriority = priorityOrder.map(({ key, nome }) => ({
      nome,
      total: periodTasks.filter((t) => t.priority === key).length,
    }));

    // Volume de vendas por estado de pagamento (substitui o breakdown do pipeline)
    const stageBreakdown: StackItem[] = [
      { label: 'Pago', color: '#0F9D58', statuses: ['pago'] },
      { label: 'Parcial', color: '#F59E0B', statuses: ['parcial'] },
      { label: 'Pendente', color: '#F96326', statuses: ['pendente'] },
      { label: 'Cancelada', color: '#94A3B8', statuses: ['cancelada'] },
    ]
      .map((group) => {
        const inGroup = dataset.sales.filter(
          (s) => group.statuses.includes(s.status) && inPeriod(s.saleDate || s.createdAt, days)
        );
        return {
          label: group.label,
          color: group.color,
          count: inGroup.length,
          value: inGroup.reduce((sum, s) => sum + (Number(s.finalAmount) || 0), 0),
        };
      })
      .filter((x) => x.count > 0);

    // Contactos recentes (resolução de responsável)
    const contactById = new Map(dataset.contacts.map((c) => [c.id, c]));
    const memberById = new Map(dataset.members.map((m) => [m.id, m]));
    const recentContacts: RecentLeadItem[] = [...dataset.contacts]
      .filter((c) => !c.archived && inPeriod(c.createdAt, days))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5)
      .map((contact) => {
        const owner = contact.ownerMemberId ? memberById.get(contact.ownerMemberId) : undefined;
        return {
          id: contact.id,
          name: contact.fullName,
          detail: [contact.sector || contact.source || '', owner?.fullName].filter(Boolean).join(' · '),
          statusLabel: contact.source || 'Contacto',
          badgeClass: 'bg-[#EEF1F5] text-[#172B4D]',
        };
      });

    // Vendas recentes (tracker de pagamentos)
    const recentSales: PaymentRow[] = [...dataset.sales]
      .filter((s) => inPeriod(s.saleDate || s.createdAt, days))
      .sort(
        (a, b) =>
          new Date(b.saleDate || b.createdAt).getTime() - new Date(a.saleDate || a.createdAt).getTime()
      )
      .slice(0, 5)
      .map((sale) => {
        const contact = contactById.get(sale.contactId);
        const owner = sale.ownerMemberId ? memberById.get(sale.ownerMemberId) : undefined;
        const paidPercent =
          Number(sale.finalAmount) > 0 ? Math.round((Number(sale.paidAmount || 0) / Number(sale.finalAmount)) * 100) : 0;
        return {
          id: sale.id,
          number: sale.saleNumber,
          client: contact?.fullName || '—',
          owner: owner?.fullName || '—',
          dateLabel: formatDatePT(sale.saleDate || sale.createdAt),
          amountLabel: formatCurrency(Number(sale.finalAmount) || 0, currency),
          paidPercent: Math.min(100, paidPercent),
          statusLabel: SALE_STATUS_LABELS[sale.status] ?? sale.status,
          statusClass: SALE_STATUS_BADGES[sale.status] ?? 'bg-[#EEF1F5] text-[#172B4D]',
        };
      });

    return {
      opportunityTimeline,
      timelineSold: revenueSeries.reduce((s, v) => s + v, 0),
      timelineLost: cancelledSeries.reduce((s, v) => s + v, 0),
      funnel,
      activity,
      taskPriority,
      stageBreakdown,
      pipelineTotalValue: stageBreakdown.reduce((s, x) => s + x.value, 0),
      pipelineOpenCount: stageBreakdown.reduce((s, x) => s + x.count, 0),
      sparks,
      heatmap,
      heatmapTotal,
      taskGauge,
      recentContacts,
      recentSales,
    };
  }, [viewDataset, days, currency]);

  const contextualStats = useMemo(() => {
    if (!dataset) return null;
    return computeContextualDashboardStats({
      roleView,
      memberId: dataset.currentMember.id,
      members: dataset.members,
      contacts: dataset.contacts,
      sales: dataset.sales,
      tasks: dataset.tasks,
      relationships: dataset.contactRelationships,
      referrals: dataset.referrals,
    });
  }, [dataset, roleView]);

  const partnerReport = useMemo(() => {
    if (!dataset) return null;
    return analyzePartnerNetwork({
      contacts: dataset.contacts,
      relationships: dataset.contactRelationships,
      referrals: dataset.referrals,
      sales: dataset.sales,
      logs: dataset.communicationLogs,
    });
  }, [dataset]);

  const activeGoalsProgress = useMemo(() => {
    if (!dataset) return [];
    return dataset.goals
      .filter((g) => g.status === 'activa')
      .slice(0, 4)
      .map((goal) => ({
        goal,
        progress: computeGoalProgress(goal, {
          members: dataset.members,
          relationships: dataset.contactRelationships,
          referrals: dataset.referrals,
          sales: dataset.sales,
        }),
      }));
  }, [dataset]);

  const attentionItems = useMemo(() => {
    if (!dataset) return [];
    const persisted = dataset.recommendations.filter((r) => r.status === 'pendente');
    const live = generateRecommendations({
      stagnationDays: dataset.workspace.strategyConfig.stagnationDays || 7,
      contacts: dataset.contacts,
      tasks: dataset.tasks,
      logs: dataset.communicationLogs,
      relationships: dataset.contactRelationships,
      referrals: dataset.referrals,
      existingRecommendations: dataset.recommendations,
    }).map((r, i) => ({
      ...r,
      id: `live-${i}`,
      workspaceId: dataset.workspace.id,
      createdAt: new Date().toISOString(),
      isLivePreview: true,
    }));

    return [...persisted.map((p) => ({ ...p, isLivePreview: false })), ...live].slice(0, 8);
  }, [dataset]);

  if (!dataset || !metrics || !contextualStats || !partnerReport) return null;

  const handleRefreshEngine = async () => {
    setRefreshing(true);
    try {
      await runIntelligenceRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const navigateFromRec = (contextType: string, contextId: string) => {
    if (contextType === 'contact') {
      setSelectedContactId(contextId);
      setActiveModule('contacts');
    } else if (contextType === 'task') {
      setActiveModule('tasks');
    } else {
      setActiveModule('intelligence');
    }
  };

  const hasPrevPeriod = days !== null;
  const heroKpis: Array<{
    label: string;
    value: string;
    icon: React.ReactNode;
    pill?: { label: string; tone: 'up' | 'down' | 'flat' };
    pillText?: string;
    sub: string;
    spark?: number[];
    sparkTone?: 'orange' | 'up' | 'down' | 'flat';
    ring?: number;
    target: AppModuleId;
  }> = [
    {
      label: 'Contactos activos',
      value: String(metrics.totalContacts),
      icon: <Users className="h-4 w-4" />,
      pill: hasPrevPeriod ? percentDelta(metrics.totalContacts, metrics.prevContacts) : undefined,
      sub: `${metrics.totalContacts} no período`,
      spark: chartsData.sparks.contacts,
      sparkTone: 'up',
      target: 'contacts',
    },
    {
      label: 'Valor vendido',
      value: formatCurrency(metrics.totalSold, currency),
      icon: <Banknote className="h-4 w-4" />,
      pill: hasPrevPeriod ? percentDelta(metrics.totalSold, metrics.prevSold) : undefined,
      sub: `${metrics.salesCount} vendas no período`,
      spark: chartsData.sparks.revenue,
      sparkTone: hasPrevPeriod && metrics.totalSold < metrics.prevSold ? 'down' : 'up',
      target: 'sales',
    },
    {
      label: 'Indicações abertas',
      value: String(metrics.openReferrals),
      icon: <UserPlus className="h-4 w-4" />,
      pill: hasPrevPeriod ? percentDelta(metrics.referralsCreated, metrics.prevReferralsCreated) : undefined,
      pillText: `${metrics.activePartners} parceiros activos`,
      sub: `${metrics.referralsCreated} novas no período`,
      spark: chartsData.sparks.referrals,
      sparkTone: 'orange',
      target: 'partners',
    },
    {
      label: 'Tarefas pendentes',
      value: String(metrics.pendingTasks),
      icon: <ClipboardList className="h-4 w-4" />,
      sub: `${metrics.doneTasks} concluídas no período`,
      spark: chartsData.sparks.tasks,
      sparkTone: 'orange',
      target: 'tasks',
    },
    {
      label: 'Taxa de conversão',
      value: metrics.conversionRate === null ? '—' : `${metrics.conversionRate}%`,
      icon: <Percent className="h-4 w-4" />,
      pill:
        metrics.conversionRate !== null && metrics.prevConversionRate !== null
          ? percentDelta(metrics.conversionRate, metrics.prevConversionRate)
          : undefined,
      sub: `${metrics.convertedReferrals} vendas de ${metrics.referralsCreated} indicações`,
      ring: metrics.conversionRate ?? undefined,
      target: 'partners',
    },
  ];

  const stripItems: Array<{ label: string; value: string; delta?: { label: string; tone: 'up' | 'down' | 'flat' }; target: AppModuleId }> = [
    {
      label: 'Contactos',
      value: String(metrics.totalContacts),
      delta: hasPrevPeriod ? percentDelta(metrics.totalContacts, metrics.prevContacts) : undefined,
      target: 'contacts',
    },
    {
      label: 'Indicações no período',
      value: String(metrics.referralsCreated),
      delta: hasPrevPeriod ? percentDelta(metrics.referralsCreated, metrics.prevReferralsCreated) : undefined,
      target: 'partners',
    },
    { label: 'Parceiros activos', value: String(metrics.activePartners), target: 'partners' },
    {
      label: 'Vendas no período',
      value: String(metrics.salesCount),
      delta: hasPrevPeriod ? percentDelta(metrics.salesCount, metrics.prevSalesCount) : undefined,
      target: 'sales',
    },
    {
      label: 'Recomendações pendentes',
      value: String(metrics.pendingRecommendations),
      target: 'recommendations',
    },
  ];

  const periodOptions: ReadonlyArray<{ id: PeriodFilter; label: string }> = [
    { id: '7d', label: '7 dias' },
    { id: '30d', label: '30 dias' },
    { id: '90d', label: '90 dias' },
    { id: 'all', label: 'Tudo' },
  ];
  const activePeriodLabel = periodOptions.find((p) => p.id === period)?.label ?? '30 dias';

  /* ---------------------------------------------------------------- */
  /* Versão mobile (< 1024px) — composição alinhada às referências     */
  /* ---------------------------------------------------------------- */
  if (!isDesktop) {
    const revenueEmpty = chartsData.timelineSold === 0 && chartsData.timelineLost === 0;
    const heroKpi = heroKpis.find((kpi) => kpi.label === 'Valor vendido');
    const tileKpis = heroKpis.filter((kpi) => kpi.label !== 'Valor vendido');

    const mobileHero: HeroStat = {
      label: 'Valor vendido',
      value: heroKpi?.value ?? formatCurrency(metrics.totalSold, currency),
      sub: `${metrics.salesCount} vendas no período`,
      delta: hasPrevPeriod ? percentDelta(metrics.totalSold, metrics.prevSold) : undefined,
      spark: chartsData.sparks.revenue,
      sparkTone: hasPrevPeriod && metrics.totalSold < metrics.prevSold ? 'down' : 'up',
    };

    const mobileKpis: KpiTile[] = tileKpis.map((kpi) => ({
      label: kpi.label,
      value: kpi.value,
      sub: kpi.sub,
      delta: kpi.pill,
      badge: kpi.pillText,
      spark: kpi.spark,
      sparkTone: kpi.sparkTone,
      target: kpi.target,
    }));

    const mobileStrip: StripTile[] = stripItems.map((item) => ({
      label: item.label,
      value: item.value,
      delta: item.delta,
      target: item.target,
    }));

    return (
      <>
        <MobileDashboard
          dataset={dataset}
          fullName={dataset.currentMember.fullName}
          workspaceName={dataset.workspace.name}
          roleLabel={ROLE_LABELS[dataset.currentMember.role]}
          currency={currency}
          period={period}
          periodOptions={periodOptions}
          onPeriodChange={(id) => setPeriod(id as PeriodFilter)}
          activePeriodLabel={activePeriodLabel}
          hero={mobileHero}
          conversionPercent={metrics.conversionRate}
          kpis={mobileKpis}
          stripItems={mobileStrip}
          revenue={{
            data: chartsData.opportunityTimeline,
            soldLabel: formatCompactCurrency(chartsData.timelineSold, currency),
            lostLabel: formatCompactCurrency(chartsData.timelineLost, currency),
            empty: revenueEmpty,
          }}
          attention={attentionItems}
          recentContacts={chartsData.recentContacts}
          recentSales={chartsData.recentSales}
          funnel={chartsData.funnel}
          stageBreakdown={chartsData.stageBreakdown}
          stageTotal={chartsData.pipelineTotalValue}
          stageCount={chartsData.pipelineOpenCount}
          goals={activeGoalsProgress}
          can={can}
          canSwitchRoleView={canSwitchRoleView}
          roleView={roleView}
          roleOptions={ROLE_VIEW_OPTIONS}
          onRoleChange={(id) => setRoleViewOverride(id as RoleView)}
          canRefreshEngine={can('intelligence.manage')}
          refreshing={refreshing}
          onRefreshEngine={() => void handleRefreshEngine()}
          onNavigate={(module) => {
            setSelectedContactId(null);
            setActiveModule(module);
          }}
          onSelectContact={(id) => {
            setSelectedContactId(id);
            setActiveModule('contacts');
          }}
          onOpenRecommendation={(item) => setSelectedRec(item)}
        />
        <RecommendationDetailModal recommendation={selectedRec} onClose={() => setSelectedRec(null)} />
      </>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Visão contextual do painel">
          {canSwitchRoleView ? (
            <div
              ref={roleViewMenuRef}
              className="relative"
              onMouseEnter={() => {
                if (isDesktop) setRoleViewMenuOpen(true);
              }}
              onMouseLeave={() => {
                if (isDesktop) setRoleViewMenuOpen(false);
              }}
            >
              <button
                type="button"
                onClick={() => setRoleViewMenuOpen((o) => !o)}
                aria-label="Seleccionar visão do painel"
                aria-expanded={roleViewMenuOpen}
                aria-haspopup="listbox"
                className="inline-flex items-center gap-2 rounded-lg border border-[#E8EBEF] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B4D] hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                <span>
                  {roleView === 'administrador'
                    ? 'Visão Administrador'
                    : roleView === 'coordenador_parceiros'
                      ? 'Visão Coordenador de Parceiros'
                      : 'Visão Vendedor'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#5E6C84]" />
              </button>
              {roleViewMenuOpen && (
                <div role="listbox" aria-label="Opções de visão" className="absolute left-0 top-full z-30 pt-1.5 w-52">
                  <div className="rounded-xl border border-[#E8EBEF] bg-white p-1 shadow-md">
                    {(
                      [
                        ['administrador', 'Visão Administrador'],
                        ['coordenador_parceiros', 'Visão Coordenador de Parceiros'],
                        ['vendedor', 'Visão Vendedor'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        role="option"
                        aria-selected={roleView === id}
                        onClick={() => {
                          setRoleViewOverride(id);
                          setRoleViewMenuOpen(false);
                        }}
                        className={`flex w-full items-center rounded-lg px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                          roleView === id
                            ? 'bg-[#172B4D] text-white'
                            : 'text-[#252A34] hover:bg-[#F7F8FA]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <span className="rounded border border-[#E8EBEF] bg-white px-3 py-1.5 text-xs font-semibold text-[#172B4D]">
              Painel: {ROLE_LABELS[dataset.currentMember.role]}
            </span>
          )}
        </div>

        <div
          ref={periodMenuRef}
          className="relative"
          onMouseEnter={() => {
            if (isDesktop) setPeriodMenuOpen(true);
          }}
          onMouseLeave={() => {
            if (isDesktop) setPeriodMenuOpen(false);
          }}
        >
            <button
              type="button"
              onClick={() => setPeriodMenuOpen((o) => !o)}
              aria-label="Seleccionar período"
              aria-expanded={periodMenuOpen}
              aria-haspopup="listbox"
              className="inline-flex items-center gap-2 rounded-lg border border-[#E8EBEF] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B4D] hover:bg-[#F7F8FA] whitespace-nowrap"
            >
              <span>{activePeriodLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#5E6C84]" />
            </button>
            {periodMenuOpen && (
              <div role="listbox" aria-label="Opções de período" className="absolute right-0 top-full z-30 pt-1.5 w-36">
                <div className="rounded-xl border border-[#E8EBEF] bg-white p-1 shadow-md">
                  {periodOptions.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      role="option"
                      aria-selected={period === p.id}
                      onClick={() => {
                        setPeriod(p.id);
                        setPeriodMenuOpen(false);
                      }}
                      className={`flex w-full items-center rounded-lg px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                        period === p.id
                          ? 'bg-[#172B4D] text-white'
                          : 'text-[#252A34] hover:bg-[#F7F8FA]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          {can('intelligence.manage') && (
            <PrimaryButton onClick={() => void handleRefreshEngine()} disabled={refreshing}>
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              Analisar Mercado
            </PrimaryButton>
          )}
      </div>

      <p className="-mt-2 text-xs text-[#6B778C]">
        {roleView === 'administrador' &&
          'Âmbito dos indicadores e gráficos: toda a organização.'}
        {roleView === 'vendedor' &&
          `Âmbito: carteira individual — apenas registos da responsabilidade de ${dataset.currentMember.fullName}.`}
        {roleView === 'coordenador_parceiros' &&
          'Âmbito: rede de parceiros — apenas indicações e negócios originados por parceiros.'}
      </p>

      {/* Indicadores comerciais — KPIs hero com sparkline/variação (LemonLead) */}
      <section aria-label="Indicadores comerciais">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {heroKpis.map((kpi) => (
            <button
              key={kpi.label}
              type="button"
              onClick={() => setActiveModule(kpi.target)}
              className="group relative rounded-2xl border border-[#E8EBEF] bg-white p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#F96326]/40 hover:shadow-md"
            >
              <span className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF1E8] text-[#F96326]">{kpi.icon}</span>
                <span className="truncate text-xs font-semibold text-[#5E6C84]">{kpi.label}</span>
              </span>
              <span className="mt-2.5 flex items-end justify-between gap-2">
                <span className="min-w-0">
                  <span className="block truncate text-[22px] font-bold leading-tight tabular-nums text-[#172B4D]">{kpi.value}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    {kpi.pill && <DeltaPill delta={kpi.pill} />}
                    {kpi.pillText && (
                      <span className="rounded-full bg-[#E6F7EE] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#0F7A43]">
                        {kpi.pillText}
                      </span>
                    )}
                    <span className="text-[11px] text-[#8993A4]">{kpi.sub}</span>
                  </span>
                </span>
                {typeof kpi.ring === 'number' ? (
                  <MiniRing percent={kpi.ring} />
                ) : kpi.spark ? (
                  <span className="shrink-0 self-end">
                    <Sparkline data={kpi.spark} tone={kpi.sparkTone ?? 'orange'} />
                  </span>
                ) : null}
              </span>
            </button>
          ))}
        </div>

        {/* Faixa compacta com os restantes indicadores */}
        <div className="mt-3 grid grid-cols-2 overflow-hidden rounded-2xl border border-[#E8EBEF] bg-white sm:grid-cols-3 lg:grid-cols-5">
          {stripItems.map((item, idx) => (
            <button
              key={item.label}
              type="button"
              onClick={() => setActiveModule(item.target)}
              className={`p-3.5 text-left transition-colors hover:bg-[#F7F8FA] ${idx > 0 ? 'border-l border-[#EFF2F6]' : ''}`}
            >
              <span className="block truncate text-[11px] font-medium text-[#6B778C]">{item.label}</span>
              <span className="mt-1 block truncate text-base font-bold tabular-nums text-[#172B4D]">{item.value}</span>
              {item.delta && (
                <span className="mt-1 block">
                  <DeltaPill delta={item.delta} />
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* Visualizações Comerciais */}
      <section className="space-y-5" aria-label="Visualizações comerciais">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <ChartCard
            className="lg:col-span-2"
            title="Evolução de Receita"
            subtitle={`Realizado vs cancelado · ${activePeriodLabel.toLowerCase()} (${currency})`}
            action={
              <span className="flex items-center gap-2 text-[11px] tabular-nums">
                <span className="rounded-full bg-[#FFF1E8] px-2 py-1 font-bold text-[#E05218]">
                  {formatCompactCurrency(chartsData.timelineSold, currency)} realizado
                </span>
                <span className="rounded-full bg-[#EEF1F5] px-2 py-1 font-bold text-[#172B4D]">
                  {formatCompactCurrency(chartsData.timelineLost, currency)} cancelado
                </span>
              </span>
            }
          >
            {chartsData.timelineSold === 0 && chartsData.timelineLost === 0 ? (
              <EmptyChart message="Registe vendas para visualizar a evolução da receita." />
            ) : (
              <OpportunitySummaryChart
                data={chartsData.opportunityTimeline}
                formatValue={(v) => formatCurrency(v, currency)}
                compactAxis={(v) => formatCompactCurrency(v, '').trim()}
              />
            )}
          </ChartCard>

          <ChartCard
            title="Contactos Recentes"
            subtitle={`Últimos registos · ${activePeriodLabel.toLowerCase()}`}
            action={
              <GhostButton onClick={() => setActiveModule('contacts')}>
                Ver todos
                <ArrowRight className="h-3.5 w-3.5" />
              </GhostButton>
            }
          >
            <RecentLeadsList
              items={chartsData.recentContacts}
              onSelect={(id) => {
                setSelectedContactId(id);
                setActiveModule('contacts');
              }}
            />
          </ChartCard>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">

          <ChartCard
            title="Funil do Clube de Parceiros"
            subtitle="Do contacto ao parceiro activo, indicação e venda"
            action={
              <GhostButton onClick={() => setActiveModule('partners')}>
                Ver parceiros
                <ArrowRight className="h-3.5 w-3.5" />
              </GhostButton>
            }
          >
            <FunnelBars items={chartsData.funnel} />
          </ChartCard>

          <ChartCard
            title="Volume por Estado de Pagamento"
            subtitle={`Valor das vendas do período · ${chartsData.pipelineOpenCount} registos`}
            action={
              <span className="text-right">
                <span className="block text-base font-bold leading-tight tabular-nums text-[#172B4D]">
                  {formatCompactCurrency(chartsData.pipelineTotalValue, currency)}
                </span>
                <span className="text-[10px] text-[#8993A4]">volume total</span>
              </span>
            }
          >
            <StackedBreakdown
              items={chartsData.stageBreakdown}
              formatValue={(v) => formatCurrency(v, currency)}
            />
          </ChartCard>

          <ChartCard
            title="Tarefas por Prioridade"
            subtitle="Distribuição das tarefas criadas no período"
            action={
              <span className="flex items-center gap-3 text-[11px] font-medium text-[#5E6C84]">
                <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#172B4D]" />Tarefas</span>
              </span>
            }
          >
            {chartsData.taskPriority.every((p) => p.total === 0) ? (
              <EmptyChart message="Sem tarefas criadas no período seleccionado." />
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartsData.taskPriority} barGap={4} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="#EDF0F4" vertical={false} />
                    <XAxis dataKey="nome" tick={{ fontSize: 11, fill: '#5E6C84' }} axisLine={false} tickLine={false} tickMargin={8} interval={0} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#5E6C84' }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: '#F7F8FA' }} />
                    <Bar dataKey="total" name="Tarefas" fill="#F96326" radius={[4, 4, 0, 0]} maxBarSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>

          <ChartCard
            title="Mapa de Actividade"
            subtitle="Interacções por dia da semana e faixa horária"
          >
            <ActivityHeatmap
              matrix={chartsData.heatmap}
              rowLabels={['00–04h', '04–08h', '08–12h', '12–16h', '16–20h', '20–24h']}
              colLabels={['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']}
              total={chartsData.heatmapTotal}
            />
          </ChartCard>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">

          <ChartCard
            title="Actividade por Canal"
            subtitle={`Interacções registadas · ${activePeriodLabel.toLowerCase()}`}
          >
            <ChannelDonut data={chartsData.activity} />
          </ChartCard>

          <ChartCard
            title="Tarefas por Estado"
            subtitle={`Distribuição das tarefas · ${activePeriodLabel.toLowerCase()}`}
            action={
              <GhostButton onClick={() => setActiveModule('tasks')}>
                Ver tarefas
                <ArrowRight className="h-3.5 w-3.5" />
              </GhostButton>
            }
          >
            <LeadStatusGauge segments={chartsData.taskGauge} />
          </ChartCard>
        </div>

        <ChartCard
          title="Vendas Recentes & Pagamentos"
          subtitle={`Transacções mais recentes · ${activePeriodLabel.toLowerCase()}`}
          action={
            <GhostButton onClick={() => setActiveModule('sales')}>
              Ver vendas
              <ArrowRight className="h-3.5 w-3.5" />
            </GhostButton>
          }
        >
          <PaymentTracker rows={chartsData.recentSales} />
        </ChartCard>
      </section>

      {/* Painel de Inteligência: O QUE MERECE A TUA ATENÇÃO? */}
      <section className="rounded-xl border border-[#E8EBEF] bg-white p-6" aria-label="O que merece a tua atenção">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EBEF] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#172B4D]">O QUE MERECE A TUA ATENÇÃO?</h2>
            <p className="mt-0.5 text-xs text-[#5E6C84]">
              Prioridades comerciais detectadas pelo motor nativo com justificação factual.
            </p>
          </div>
          <GhostButton onClick={() => setActiveModule('recommendations')}>
            Ver todas
            <ArrowRight className="h-3.5 w-3.5" />
          </GhostButton>
        </div>

        {attentionItems.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-medium text-[#172B4D]">Sem alertas críticos pendentes neste momento.</p>
            <p className="mt-1 text-xs text-[#5E6C84]">
              À medida que registar contactos, relacionamentos, indicações e tarefas, o motor destacará aqui as acções prioritárias.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E8EBEF]">
            {attentionItems.map((rec) => (
              <div
                key={rec.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedRec(rec)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedRec(rec);
                  }
                }}
                className="flex cursor-pointer flex-col gap-3 rounded-lg px-2 py-4 -mx-2 transition-colors hover:bg-[#F7F8FA] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold capitalize ${
                        rec.priority === 'alta'
                          ? 'bg-[#FFF1E8] text-[#E05218]'
                          : rec.priority === 'media'
                            ? 'bg-[#EEF1F5] text-[#172B4D]'
                            : 'bg-[#F7F8FA] text-[#5E6C84]'
                      }`}
                    >
                      Prioridade {rec.priority}
                    </span>
                    <span className="text-[#C1C7D0]">·</span>
                    <span className="text-[#6B778C] capitalize">{rec.contextType}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#172B4D]">{rec.title}</p>
                  <p className="text-xs text-[#5E6C84]">
                    <strong className="font-medium text-[#252A34]">Motivo:</strong> {rec.reason}
                  </p>
                  <p className="text-xs text-[#172B4D]">
                    <strong className="font-medium">Acção sugerida:</strong> {rec.suggestedAction}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <GhostButton onClick={() => navigateFromRec(rec.contextType, rec.contextId)}>
                    Abrir registo
                  </GhostButton>
                  {!rec.isLivePreview && can('intelligence.manage') && (
                    <button
                      type="button"
                      onClick={() => void resolveRecommendation(rec.id, 'aplicada', 'positivo', 'Acção executada a partir do dashboard')}
                      className="rounded-lg bg-[#172B4D] px-3 py-2 text-xs font-medium text-white hover:bg-[#1E3A6A] whitespace-nowrap"
                    >
                      Marcar aplicada
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Painel Contextual por Perfil */}
      <section className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-4" aria-label="Resumo contextual por perfil">
        {roleView === 'vendedor' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EBEF] pb-3">
              <div>
                <h2 className="text-sm font-bold text-[#172B4D]">Carteira Comercial Individual — {dataset.currentMember.fullName}</h2>
                <p className="text-xs text-[#5E6C84]">Contactos na carteira, indicações em curso, tarefas pendentes e vendas fechadas.</p>
              </div>
              <GhostButton onClick={() => setActiveModule('contacts')}>
                Abrir carteira
                <ArrowRight className="h-3.5 w-3.5" />
              </GhostButton>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[11px] text-[#5E6C84]">Meus contactos</p>
                <p className="mt-1 text-lg font-bold text-[#172B4D] tabular-nums">{contextualStats.seller.activeContacts}</p>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[11px] text-[#5E6C84]">Indicações abertas</p>
                <p className="mt-1 text-lg font-bold text-[#172B4D] tabular-nums">{contextualStats.seller.openReferrals}</p>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[11px] text-[#5E6C84]">Valor em negociação</p>
                <p className="mt-1 text-sm font-bold text-[#172B4D] tabular-nums">{formatCurrency(contextualStats.seller.negotiationValue, currency)}</p>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[11px] text-[#5E6C84]">Tarefas pendentes</p>
                <p className="mt-1 text-lg font-bold text-[#F96326] tabular-nums">{contextualStats.seller.pendingTasks}</p>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[11px] text-[#5E6C84]">Vendas fechadas</p>
                <p className="mt-1 text-lg font-bold text-[#0F9D58] tabular-nums">{contextualStats.seller.closedSalesCount}</p>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[11px] text-[#5E6C84]">Minha conversão de indicações</p>
                <p className="mt-1 text-lg font-bold text-[#172B4D] tabular-nums">{contextualStats.seller.conversionRate === null ? '—' : `${contextualStats.seller.conversionRate}%`}</p>
              </div>
            </div>
          </>
        )}

        {roleView === 'coordenador_parceiros' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EBEF] pb-3">
              <div>
                <h2 className="text-sm font-bold text-[#172B4D]">Rede de Parceiros & Indicações</h2>
                <p className="text-xs text-[#5E6C84]">Candidatos em recrutamento, activação, parceiros inactivos e volume originado por indicações.</p>
              </div>
              <GhostButton onClick={() => setActiveModule('partners')}>
                Gerir Parceiros
                <ArrowRight className="h-3.5 w-3.5" />
              </GhostButton>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[11px] text-[#5E6C84]">Candidatos em funil</p>
                <p className="mt-1 text-lg font-bold text-[#172B4D] tabular-nums">{contextualStats.partnerCoordinator.totalCandidates}</p>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[11px] text-[#5E6C84]">Registados / Activos / Inactivos</p>
                <p className="mt-1 text-sm font-bold text-[#172B4D] tabular-nums">
                  {contextualStats.partnerCoordinator.registeredPartners} /{' '}
                  <span className="text-[#0F9D58]">{contextualStats.partnerCoordinator.activePartners}</span> /{' '}
                  <span className="text-[#DC2626]">{contextualStats.partnerCoordinator.inactivePartners}</span>
                </p>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[11px] text-[#5E6C84]">Indicações & Vendas de parceiros</p>
                <p className="mt-1 text-sm font-bold text-[#172B4D] tabular-nums">
                  {contextualStats.partnerCoordinator.newReferrals} ind. · {contextualStats.partnerCoordinator.partnerOriginatedSales} vendas
                </p>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[11px] text-[#5E6C84]">Volume originado ({contextualStats.partnerCoordinator.partnerConversionRate === null ? '—' : `${contextualStats.partnerCoordinator.partnerConversionRate}%`} conv. das indicações)</p>
                <p className="mt-1 text-sm font-bold text-[#F96326] tabular-nums">
                  {formatCurrency(contextualStats.partnerCoordinator.partnerOriginatedRevenue, currency)}
                </p>
              </div>
            </div>
            {(partnerReport.neverActivatedPartners.length > 0 || partnerReport.becameInactivePartners.length > 0) && (
              <div className="flex flex-wrap gap-3 text-xs text-[#5E6C84]">
                {partnerReport.neverActivatedPartners.length > 0 && (
                  <span className="rounded border border-[#F96326]/30 bg-[#FFF8F5] px-2.5 py-1 text-[#172B4D]">
                    <strong className="text-[#F96326]">{partnerReport.neverActivatedPartners.length}</strong> parceiro(s) registado(s) ainda sem activação
                  </span>
                )}
                {partnerReport.becameInactivePartners.length > 0 && (
                  <span className="rounded border border-[#E8EBEF] bg-[#F7F8FA] px-2.5 py-1 text-[#172B4D]">
                    <strong>{partnerReport.becameInactivePartners.length}</strong> parceiro(s) inactivo(s) para reactivar
                  </span>
                )}
              </div>
            )}
          </>
        )}

        {roleView === 'administrador' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EBEF] pb-3">
              <div>
                <h2 className="text-sm font-bold text-[#172B4D]">Visão Global Executiva — Directo vs. Rede de Parceiros</h2>
                <p className="text-xs text-[#5E6C84]">Desempenho consolidado por canal comercial, equipa e responsável.</p>
              </div>
              <GhostButton onClick={() => setActiveModule('goals')}>
                Metas & Desempenho
                <ArrowRight className="h-3.5 w-3.5" />
              </GhostButton>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[11px] text-[#5E6C84]">Receita Global Consolidada</p>
                <p className="mt-1 text-lg font-bold text-[#172B4D] tabular-nums">
                  {formatCurrency(contextualStats.admin.globalRevenue, currency)}
                </p>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[11px] text-[#5E6C84]">Vendas Directas</p>
                <p className="mt-1 text-lg font-bold text-[#172B4D] tabular-nums">
                  {formatCurrency(contextualStats.admin.directShareRevenue, currency)}
                </p>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[11px] text-[#5E6C84]">Originado por Parceiros</p>
                <p className="mt-1 text-lg font-bold text-[#F96326] tabular-nums">
                  {formatCurrency(contextualStats.admin.partnerShareRevenue, currency)}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 pt-1">
              <div className="rounded-lg border border-[#E8EBEF] p-3">
                <p className="mb-2 text-xs font-bold text-[#172B4D]">Desempenho por Equipa</p>
                <div className="divide-y divide-[#E8EBEF] text-xs">
                  {contextualStats.admin.teamBreakdown.map((tm) => (
                    <div key={tm.teamName} className="flex items-center justify-between py-1.5">
                      <span className="font-medium text-[#172B4D]">{tm.teamName}</span>
                      <span className="tabular-nums text-[#5E6C84]">
                        {tm.openReferrals} indicações · {tm.salesCount} vendas ·{' '}
                        <strong className="text-[#172B4D]">{formatCurrency(tm.revenue, currency)}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] p-3">
                <p className="mb-2 text-xs font-bold text-[#172B4D]">Resultados por Responsável</p>
                <div className="divide-y divide-[#E8EBEF] text-xs">
                  {contextualStats.admin.ownerBreakdown.slice(0, 5).map((ow) => (
                    <div key={ow.memberId} className="flex items-center justify-between py-1.5">
                      <span className="font-medium text-[#172B4D]">
                        {ow.fullName} <span className="text-[#6B778C]">({ROLE_LABELS[ow.role as RoleType] ?? ow.role})</span>
                      </span>
                      <span className="tabular-nums text-[#5E6C84]">
                        {ow.salesCount} vendas · <strong className="text-[#172B4D]">{formatCurrency(ow.revenue, currency)}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {activeGoalsProgress.length > 0 && (
          <div className="border-t border-[#E8EBEF] pt-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-bold text-[#172B4D]">Metas Activas em Curso</p>
              <button
                type="button"
                onClick={() => setActiveModule('goals')}
                className="text-xs font-semibold text-[#F96326] hover:underline"
              >
                Ver todas as metas
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {activeGoalsProgress.map(({ goal, progress }) => (
                <div key={goal.id} className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-2.5">
                  <p className="truncate text-xs font-semibold text-[#172B4D]">{goal.title}</p>
                  <p className="text-[11px] text-[#5E6C84]">{GOAL_METRIC_LABELS[goal.metricKey]}</p>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-[#E8EBEF]">
                    <div
                      className={`h-full ${progress.achieved ? 'bg-[#0F9D58]' : 'bg-[#F96326]'}`}
                      style={{ width: `${progress.progressPercent}%` }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums text-[#172B4D]">
                    <span>
                      {goal.metricKey === 'volume_vendas'
                        ? formatCurrency(progress.actualValue, currency)
                        : goal.metricKey === 'taxa_conversao'
                          ? `${progress.actualValue}%`
                          : progress.actualValue}
                    </span>
                    <span className="font-bold">{progress.progressPercent}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <RecommendationDetailModal recommendation={selectedRec} onClose={() => setSelectedRec(null)} />

    </div>
  );
}
