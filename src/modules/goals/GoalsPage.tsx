import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Handshake,
  Mail,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  User,
  Users,
} from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import {
  GOAL_HEALTH_META,
  GOAL_METRIC_LABELS,
  computeGoalProgress,
  type GoalHealth,
} from '../intelligence/engine';
import { formatCompactCurrency, formatCurrency, formatDatePT } from '../../lib/formatters';
import {
  EmptyState,
  FieldLabel,
  GhostButton,
  Modal,
  PrimaryButton,
  inputClassName,
} from '../../components/ui/Primitives';
import type {
  CommunicationLog,
  Goal,
  GoalMetricKey,
  GoalScope,
  Task,
  TaskType,
} from '../../types/crm';
import { GoalDetailModal } from './GoalDetailModal';
import { GoalsGridView } from './GoalsGridView';

/* ------------------------------------------------------------------ */
/* Tokens visuais NovaNest                                             */
/* ------------------------------------------------------------------ */

const NOVA = {
  indigo: '#5250E4',
  indigoHover: '#4442CC',
  lavender: '#EAE8FD',
  lavenderDeep: '#ECEAFD',
  mint: '#5CC8B0',
  blue: '#64A8F5',
  purple: '#9C85EE',
  track: '#ECEEF6',
};

/** Card no padrão `.nova-card` do NovaNest. */
const CARD =
  'rounded-[18px] border border-[rgba(235,237,246,0.72)] bg-white shadow-[0_6px_24px_-10px_rgba(42,48,108,0.06),0_1px_3px_rgba(42,48,108,0.025)]';

const HERO_BANNER_SRC = '/hero_pastel.jpg';

const SCOPE_META: Record<GoalScope, { label: string; icon: typeof User; tileBg: string; iconColor: string; dot: string }> = {
  individual: { label: 'Individual', icon: User, tileBg: '#ECEAFD', iconColor: '#5250E4', dot: '#5250E4' },
  equipa: { label: 'Equipa', icon: Users, tileBg: '#E3F0FE', iconColor: '#2B7CD3', dot: '#64A8F5' },
  rede: { label: 'Rede de Parceiros', icon: Handshake, tileBg: '#E4F7F1', iconColor: '#1E9E7A', dot: '#5CC8B0' },
  global: { label: 'Global do Negócio', icon: Globe, tileBg: '#F1ECFE', iconColor: '#7C5CD6', dot: '#9C85EE' },
};

const HEALTH_COLOR: Record<GoalHealth, string> = {
  no_ritmo: '#4EB89F',
  atencao: '#F5A623',
  risco: '#E0655F',
  atingida: '#5CC8B0',
  futura: NOVA.blue,
  expirada: '#9CA3AF',
  sem_prazo: '#9CA3AF',
};

const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chamada: 'Chamada',
  reuniao: 'Reunião',
  seguimento: 'Seguimento',
  envio_proposta: 'Envio de proposta',
  contacto: 'Contacto',
  recrutamento_parceiro: 'Recrutamento',
  acompanhamento_parceiro: 'Acompanhamento',
  formacao: 'Formação',
  indicacao: 'Indicação',
  outra: 'Tarefa',
};

const PRIORITY_DOT: Record<Task['priority'], string> = {
  urgente: '#D14338',
  alta: '#F5A623',
  media: '#64A8F5',
  baixa: '#9CA3AF',
};

const EMPTY_FORM = {
  title: '',
  metricKey: 'volume_vendas' as GoalMetricKey,
  scope: 'individual' as GoalScope,
  ownerMemberId: '',
  partnerContactId: '',
  teamName: '',
  targetValue: '1000000',
  periodStart: '',
  periodEnd: '',
  notes: '',
};

function formFromGoal(goal: Goal) {
  return {
    title: goal.title,
    metricKey: goal.metricKey,
    scope: goal.scope,
    ownerMemberId: goal.ownerMemberId || '',
    partnerContactId: goal.partnerContactId || '',
    teamName: goal.teamName || '',
    targetValue: String(goal.targetValue),
    periodStart: goal.periodStart || '',
    periodEnd: goal.periodEnd || '',
    notes: goal.notes || '',
  };
}

/* ------------------------------------------------------------------ */
/* Ícones NovaNest (copiados de novanest/src/components/Icons.tsx)     */
/* ------------------------------------------------------------------ */

function SunGreetingIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <circle cx="20" cy="20" r="8.8" fill="#FFC53D" />
      <g stroke="#FFC53D" strokeWidth="2.9" strokeLinecap="round">
        <line x1="20" y1="4.2" x2="20" y2="7.8" />
        <line x1="20" y1="32.2" x2="20" y2="35.8" />
        <line x1="4.2" y1="20" x2="7.8" y2="20" />
        <line x1="32.2" y1="20" x2="35.8" y2="20" />
        <line x1="8.8" y1="8.8" x2="11.3" y2="11.3" />
        <line x1="28.7" y1="28.7" x2="31.2" y2="31.2" />
        <line x1="31.2" y1="8.8" x2="28.7" y2="11.3" />
        <line x1="11.3" y1="28.7" x2="8.8" y2="31.2" />
      </g>
    </svg>
  );
}

function ChannelIcon({ channel }: { channel: string }) {
  const c = channel.toLowerCase();
  const cls = 'h-[18px] w-[18px]';
  if (c.includes('whats') || c.includes('mensag')) return <MessageCircle className={cls} />;
  if (c.includes('mail') || c.includes('email')) return <Mail className={cls} />;
  if (c.includes('tel') || c.includes('fone') || c.includes('chamada')) return <Phone className={cls} />;
  if (c.includes('presen') || c.includes('meet')) return <CalendarDays className={cls} />;
  return <MessageCircle className={cls} />;
}

function ChannelTile({ channel }: { channel: string }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF4FE] text-[#4385ED]">
      <ChannelIcon channel={channel} />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Componentes no estilo NovaNest                                      */
/* ------------------------------------------------------------------ */

/** Anel de progresso SVG — padrão `HabitRing` do OverviewView. */
function NovaRing({
  percent,
  color,
  size = 64,
  stroke = 5.8,
  children,
}: {
  percent: number;
  color: string;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
}) {
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const pct = Math.min(1, Math.max(0, percent / 100));
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#EEF0F7" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct)}
          className="transition-all duration-300 ease-out"
        />
      </svg>
      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  );
}

/** Anel de "score" com número ao centro — padrão `WellnessScoreRing`. */
function ScoreRing({ score, label, size = 88 }: { score: number; label: string; size?: number }) {
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const pct = Math.min(100, Math.max(0, score)) / 100;
  return (
    <div className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90">
        <defs>
          <linearGradient id="goalScoreGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#60C8B0" />
            <stop offset="55%" stopColor="#67A9F4" />
            <stop offset="100%" stopColor="#9A83F2" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#EEF0F7" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#goalScoreGrad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct)}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[19px] font-bold leading-none tabular-nums text-[#171A2B]">{score}</span>
        <span className="mt-0.5 text-[9px] font-medium leading-tight text-[#70758B]">{label}</span>
      </div>
    </div>
  );
}

function PersonAvatar({ name, size = 23 }: { name: string | null | undefined; size?: number }) {
  const initials = name
    ? name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join('')
    : '—';
  return (
    <span
      title={name ?? undefined}
      className="flex shrink-0 items-center justify-center rounded-full bg-[#ECEAFD] font-semibold text-[#3C3F5A] ring-[1.5px] ring-white"
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.38)) }}
    >
      {initials}
    </span>
  );
}

function formatGoalMetricValue(metricKey: GoalMetricKey, val: number, currency?: string): string {
  if (metricKey === 'volume_vendas') return formatCurrency(val, currency);
  if (metricKey === 'taxa_conversao') return `${val}%`;
  return String(val);
}

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diffMin = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `há ${diffMin}min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `há ${diffH}h`;
  const diffD = Math.floor(diffH / 24);
  if (diffD < 7) return `há ${diffD}d`;
  return formatDatePT(iso);
}

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */

export function GoalsPage() {
  const { dataset, can, createGoal, updateGoal, deleteGoal, updateTask, setActiveModule, notify } = useCRM();

  const [dayOffset, setDayOffset] = useState(0);
  const [view, setView] = useState<'overview' | 'metas'>('overview');
  const [detailGoalId, setDetailGoalId] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [docMenuId, setDocMenuId] = useState<string | null>(null);
  const [periodScope, setPeriodScope] = useState<'mes' | 'trimestre' | 'todos'>('mes');
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [showAllHealth, setShowAllHealth] = useState(false);
  const [bannerFailed, setBannerFailed] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [editReason, setEditReason] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);

  const today = new Date().toISOString().slice(0, 10);
  const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  /* ---------------- Metas ---------------- */

  const goalsWithProgress = useMemo(() => {
    if (!dataset) return [];
    return dataset.goals.map((goal) => ({
      goal,
      progress: computeGoalProgress(goal, {
        members: dataset.members,
        relationships: dataset.contactRelationships,
        referrals: dataset.referrals,
        sales: dataset.sales,
      }),
    }));
  }, [dataset]);

  const filteredGoals = useMemo(() => {
    return [...goalsWithProgress].sort((a, b) => {
      const da = a.progress.daysRemaining ?? 9999;
      const db = b.progress.daysRemaining ?? 9999;
      if (da !== db) return da - db;
      return b.progress.progressPercent - a.progress.progressPercent;
    });
  }, [goalsWithProgress]);

  const kpis = useMemo(() => {
    const active = goalsWithProgress.filter(({ goal }) => goal.status === 'activa');
    const achieved = goalsWithProgress.filter(({ progress }) => progress.achieved);
    const atRisk = active.filter(
      ({ progress }) => progress.health === 'risco' || progress.health === 'atencao'
    );
    const avgProgress = active.length
      ? Math.round(active.reduce((s, { progress }) => s + progress.progressPercent, 0) / active.length)
      : 0;
    return { total: goalsWithProgress.length, active: active.length, achieved: achieved.length, atRisk: atRisk.length, avgProgress };
  }, [goalsWithProgress]);

  /** Metas do período escolhido no card "Desempenho". */
  const periodGoals = useMemo(() => {
    if (periodScope === 'todos') return goalsWithProgress;
    const now = new Date();
    const monthPrefix = now.toISOString().slice(0, 7);
    const quarterStart = Math.floor(now.getMonth() / 3) * 3 + 1;
    const year = now.getFullYear();
    const quarterPrefixes = [quarterStart, quarterStart + 1, quarterStart + 2].map((m) =>
      `${year}-${String(m).padStart(2, '0')}`
    );
    return goalsWithProgress.filter(({ goal }) => {
      const end = goal.periodEnd?.slice(0, 7);
      if (!end) return false;
      return periodScope === 'mes' ? end === monthPrefix : quarterPrefixes.includes(end);
    });
  }, [goalsWithProgress, periodScope]);

  /* ---------------- Foco de Hoje (tasks do dia) ---------------- */

  const focusDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    return d.toISOString().slice(0, 10);
  }, [dayOffset]);

  const focusTasks = useMemo(() => {
    if (!dataset) return [];
    return dataset.tasks
      .filter((t) => (t.dueDate || '').slice(0, 10) === focusDate && t.status !== 'cancelada' && t.status !== 'concluida')
      .sort((a, b) => (a.dueTime || '').localeCompare(b.dueTime || ''))
      .slice(0, 6);
  }, [dataset, focusDate]);

  const focusDayLabel = useMemo(() => {
    const d = new Date(`${focusDate}T12:00:00`);
    const weekday = d.toLocaleDateString('pt-PT', { weekday: 'short' }).replace('.', '');
    return `${weekday}, ${d.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })}`;
  }, [focusDate]);

  /* ---------------- Registos recentes (comunicações) ---------------- */

  const recentLogs = useMemo(() => {
    if (!dataset) return [];
    return [...dataset.communicationLogs]
      .sort((a, b) => (b.occurredAt || '').localeCompare(a.occurredAt || ''))
      .slice(0, 3);
  }, [dataset]);

  const contactName = (id?: string | null) =>
    id ? dataset?.contacts.find((c) => c.id === id)?.fullName ?? null : null;

  /* ---------------- Esta semana (contribuições p/ metas) ---------------- */

  const last7 = useMemo(() => {
    const DAY = 86_400_000;
    const counts = new Map<string, number>();
    for (const { progress } of goalsWithProgress) {
      for (const c of progress.contributions) counts.set(c.date, (counts.get(c.date) ?? 0) + 1);
    }
    const todayMs = Date.parse(`${today}T00:00:00Z`);
    const days: { iso: string; label: string; count: number }[] = [];
    let max = 0;
    for (let i = 6; i >= 0; i--) {
      const iso = new Date(todayMs - i * DAY).toISOString().slice(0, 10);
      const count = counts.get(iso) ?? 0;
      if (count > max) max = count;
      days.push({ iso, label: `${iso.slice(8, 10)}/${iso.slice(5, 7)}`, count });
    }
    return { days, max, total: days.reduce((s, d) => s + d.count, 0) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goalsWithProgress, today]);

  /* ---------------- Desempenho comercial (vendas no período) ---------------- */

  const periodSales = useMemo(() => {
    if (!dataset) return { volume: 0, count: 0, products: [] as { label: string; amount: number; color: string }[] };
    const now = new Date();
    const monthPrefix = now.toISOString().slice(0, 7);
    const quarterStart = Math.floor(now.getMonth() / 3) * 3 + 1;
    const year = now.getFullYear();
    const quarterPrefixes = [quarterStart, quarterStart + 1, quarterStart + 2].map((m) =>
      `${year}-${String(m).padStart(2, '0')}`
    );
    const sales = dataset.sales.filter((s) => {
      if (s.status === 'cancelada') return false;
      const d = (s.saleDate || s.createdAt || '').slice(0, 7);
      if (periodScope === 'todos') return true;
      return periodScope === 'mes' ? d === monthPrefix : quarterPrefixes.includes(d);
    });
    const volume = sales.reduce((sum, s) => sum + (Number(s.finalAmount) || 0), 0);
    const productTotals = new Map<string, number>();
    for (const s of sales) {
      for (const item of s.items ?? []) {
        const product = item.productId ? dataset.products.find((p) => p.id === item.productId) : null;
        const label = product?.name || item.description || 'Outros';
        productTotals.set(label, (productTotals.get(label) ?? 0) + (Number(item.totalPrice) || 0));
      }
    }
    const palette = ['#A495F5', '#64A8F5', '#5CC8B0', '#F5A623', '#E0655F'];
    const products = [...productTotals.entries()]
      .map(([label, amount], i) => ({ label, amount, color: palette[i % palette.length] }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 4);
    return { volume, count: sales.length, products };
  }, [dataset, periodScope]);

  const volumeTarget = useMemo(() => {
    // Soma dos alvos de metas de volume activas — "orçamento" do donut.
    return goalsWithProgress
      .filter(({ goal }) => goal.metricKey === 'volume_vendas' && goal.status === 'activa')
      .reduce((sum, { goal }) => sum + (Number(goal.targetValue) || 0), 0);
  }, [goalsWithProgress]);

  /* ---------------- Saúde / recomendações ---------------- */

  const healthBreakdown = useMemo(
    () =>
      (Object.keys(GOAL_HEALTH_META) as GoalHealth[])
        .map((health) => ({
          health,
          count: goalsWithProgress.filter(({ progress }) => progress.health === health).length,
        }))
        .filter((entry) => showAllHealth || entry.count > 0),
    [goalsWithProgress, showAllHealth]
  );

  const withoutRisk = goalsWithProgress.filter(
    ({ progress }) => progress.health === 'no_ritmo' || progress.health === 'atingida'
  ).length;

  const upcomingDeadlines = useMemo(
    () =>
      goalsWithProgress
        .filter(
          ({ goal, progress }) =>
            goal.status === 'activa' && progress.daysRemaining !== null && progress.daysRemaining >= 0
        )
        .sort((a, b) => (a.progress.daysRemaining ?? 0) - (b.progress.daysRemaining ?? 0))
        .slice(0, 5),
    [goalsWithProgress]
  );

  const achievedRecent = useMemo(
    () =>
      goalsWithProgress
        .filter(({ progress }) => progress.achieved)
        .sort((a, b) => (b.goal.periodEnd || '').localeCompare(a.goal.periodEnd || ''))
        .slice(0, 3),
    [goalsWithProgress]
  );

  /** Recomendações derivadas dos dados — padrão "AI Recommendations". */
  const recommendations = useMemo(() => {
    const items: { key: string; icon: typeof AlertTriangle; tileBg: string; iconColor: string; title: string; sub: string; goalId?: string }[] = [];
    const currency = dataset?.workspace.currency;
    const atRisk = goalsWithProgress.filter(
      ({ goal, progress }) => goal.status === 'activa' && (progress.health === 'risco' || progress.health === 'atencao')
    );
    for (const { goal, progress } of atRisk.slice(0, 2)) {
      items.push({
        key: `risk-${goal.id}`,
        icon: AlertTriangle,
        tileBg: '#FDECEC',
        iconColor: '#D14338',
        title: `Acompanhar "${goal.title}"`,
        sub: `Falta ${formatGoalMetricValue(goal.metricKey, progress.remainingValue, currency)} com ${progress.timeElapsedPercent}% do tempo decorrido.`,
        goalId: goal.id,
      });
    }
    const endingSoon = goalsWithProgress
      .filter(
        ({ goal, progress }) =>
          goal.status === 'activa' &&
          !progress.achieved &&
          progress.daysRemaining !== null &&
          progress.daysRemaining >= 0 &&
          progress.daysRemaining <= 15
      )
      .sort((a, b) => (a.progress.daysRemaining ?? 0) - (b.progress.daysRemaining ?? 0));
    for (const { goal, progress } of endingSoon.slice(0, Math.max(0, 3 - items.length))) {
      items.push({
        key: `due-${goal.id}`,
        icon: Clock,
        tileBg: '#FEF6E4',
        iconColor: '#B97E10',
        title: `Preparar fecho de "${goal.title}"`,
        sub: `Prazo em ${progress.daysRemaining}d — ${progress.progressPercent}% concluído.`,
        goalId: goal.id,
      });
    }
    const stalled = goalsWithProgress.filter(
      ({ goal, progress }) =>
        goal.status === 'activa' && !progress.achieved && progress.contributions.length === 0 && progress.timeElapsedPercent > 20
    );
    for (const { goal, progress } of stalled.slice(0, Math.max(0, 3 - items.length))) {
      items.push({
        key: `stalled-${goal.id}`,
        icon: Sparkles,
        tileBg: NOVA.lavender,
        iconColor: NOVA.indigo,
        title: `Retomar "${goal.title}"`,
        sub: `${progress.timeElapsedPercent}% do período decorrido sem registos.`,
        goalId: goal.id,
      });
    }
    if (items.length === 0) {
      items.push({
        key: 'all-good',
        icon: CheckCircle2,
        tileBg: '#E4F7F1',
        iconColor: '#1E9E7A',
        title: 'Tudo em ritmo neste período',
        sub: kpis.total
          ? `${kpis.achieved} de ${kpis.total} metas atingidas.`
          : 'Crie a primeira meta para acompanhar o progresso.',
      });
    }
    return items.slice(0, 3);
  }, [goalsWithProgress, kpis, dataset?.workspace.currency]);

  /* ---------------- Derivados ---------------- */

  const firstName = dataset?.currentMember.fullName.split(' ')[0] ?? '';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 19 ? 'Boa tarde' : 'Boa noite';

  const ringStats = [
    { label: 'Activas', value: `${kpis.active}/${kpis.total}`, percent: kpis.total ? (kpis.active / kpis.total) * 100 : 0, color: NOVA.indigo, icon: Target },
    { label: 'Atingidas', value: `${kpis.achieved}/${kpis.total}`, percent: kpis.total ? (kpis.achieved / kpis.total) * 100 : 0, color: NOVA.mint, icon: CheckCircle2 },
    { label: 'Em risco', value: `${kpis.atRisk}/${kpis.active}`, percent: kpis.active ? (kpis.atRisk / kpis.active) * 100 : 0, color: '#E0655F', icon: AlertTriangle },
    { label: 'Progresso', value: `${kpis.avgProgress}%`, percent: kpis.avgProgress, color: NOVA.purple, icon: TrendingUp },
  ];

  if (!dataset) return null;

  const currency = dataset.workspace.currency;
  const teams = Array.from(
    new Set(dataset.members.map((m) => m.teamName).filter((t): t is string => Boolean(t && t.trim())))
  );
  const partnerContacts = dataset.contacts.filter((c) =>
    dataset.contactRelationships.some((r) => r.contactId === c.id && r.relationshipType === 'parceiro')
  );

  const goalOwnerName = (goal: Goal): string | null => {
    if (goal.partnerContactId) {
      return dataset.contacts.find((c) => c.id === goal.partnerContactId)?.fullName ?? null;
    }
    if (goal.ownerMemberId) {
      return dataset.members.find((m) => m.id === goal.ownerMemberId)?.fullName ?? null;
    }
    if (goal.scope === 'equipa') return goal.teamName ? `Equipa ${goal.teamName}` : null;
    return null;
  };

  const focusGoal = (goalId: string) => {
    setDetailGoalId(goalId);
  };

  const scrollToList = () => {
    window.setTimeout(() => {
      document.getElementById('metas-lista')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const toggleTaskDone = (task: Task) => {
    const done = task.status === 'concluida';
    void updateTask(task.id, { status: done ? 'pendente' : 'concluida' });
  };

  const openCreate = () => {
    setEditingGoal(null);
    setEditReason('');
    setForm({
      ...EMPTY_FORM,
      ownerMemberId: dataset.currentMember.id,
      teamName: teams[0] || '',
      periodStart: today,
      periodEnd: nextMonth,
    });
    setModalOpen(true);
  };

  const openEdit = (goal: Goal) => {
    setEditingGoal(goal);
    setEditReason('');
    setForm(formFromGoal(goal));
    setModalOpen(true);
  };

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: form.title,
      metricKey: form.metricKey,
      scope: form.scope,
      ownerMemberId: form.scope === 'individual' && !form.partnerContactId ? form.ownerMemberId || null : null,
      partnerContactId: form.partnerContactId || null,
      teamName: form.scope === 'equipa' ? form.teamName : '',
      targetValue: Number(form.targetValue) || 1,
      periodStart: form.periodStart,
      periodEnd: form.periodEnd,
      notes: form.notes,
    };
    if (editingGoal) {
      await updateGoal(editingGoal.id, payload, editReason);
    } else {
      const created = await createGoal(payload);
      if (!created) return;
      notify('success', `Meta "${form.title}" criada.`);
    }
    setModalOpen(false);
  };

  const cycleDay = (dir: -1 | 1) => {
    setDayOffset((prev) => {
      const next = prev + dir;
      if (next > 1) return -1;
      if (next < -1) return 1;
      return next;
    });
  };

  /* ================================================================== */
  /* Render — OverviewView do NovaNest adaptado ao CRM                   */
  /* ================================================================== */

  return (
    <div className="space-y-4 pb-6">
      {/* Hero — saudação + imagem pastel (padrão OverviewView) */}
      <section className="relative flex min-h-[118px] flex-col justify-between gap-4 overflow-hidden rounded-[20px] px-1 py-4 sm:flex-row sm:items-center sm:px-2">
        {/* Imagem gerada à direita com fade esquerdo para o canvas */}
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-full select-none overflow-hidden rounded-r-[20px] md:w-[66%]"
          aria-hidden="true"
        >
          {!bannerFailed ? (
            <img
              src={HERO_BANNER_SRC}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setBannerFailed(true)}
              className="h-full w-full object-cover object-[72%_66%] opacity-95"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-r from-[#F6F7FC] via-[#EBE8FB] to-[#DDE5F7]" />
          )}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, #F7F8FA 0%, #F7F8FA 24%, rgba(247,248,250,0.82) 38%, rgba(247,248,250,0.22) 55%, rgba(247,248,250,0) 72%)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(247,248,250,0.45) 0%, rgba(247,248,250,0) 24%, rgba(247,248,250,0) 80%, rgba(247,248,250,0.5) 100%)',
            }}
          />
        </div>

        <div className="relative z-10 max-w-xl">
          <h1 className="flex items-center gap-2.5 text-[26px] font-bold leading-[1.12] tracking-[-0.028em] text-[#171A2B] sm:text-[34px]">
            <span>
              {greeting}, {firstName}
            </span>
            <SunGreetingIcon className="h-8 w-8 shrink-0 sm:h-9 sm:w-9 -mt-0.5" />
          </h1>
          <p className="mt-1.5 text-[14px] text-[#5B6076] sm:text-[15px]">
            {dataset.goals.length === 0
              ? 'Defina a primeira meta e deixe o progresso medir-se sozinho.'
              : 'O seu dia comercial, as metas e o desempenho — tudo num só lugar.'}
          </p>
        </div>

        <div className="relative z-10 flex shrink-0 flex-wrap items-center gap-3 self-start sm:self-center">
          <div className="hidden rounded-[22px] bg-white/55 px-5 py-3 backdrop-blur-md sm:block">
            <p className="text-[14px] font-semibold leading-snug text-[#1E2235]">
              Progresso acima
              <br />
              de perfeição.
            </p>
            <p className="mt-0.5 text-[10.5px] text-[#5B6076]">
              {kpis.achieved} de {kpis.total} metas atingidas · ritmo médio de {kpis.avgProgress}%
            </p>
            <button
              type="button"
              onClick={() => setView('metas')}
              className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#5250E4] px-3 py-1.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#4442CC]"
            >
              Ver minhas metas
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>
          {can('goals.manage') && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#5250E4] px-5 text-[13.5px] font-semibold text-white shadow-sm transition-colors hover:bg-[#4442CC]"
            >
              <Plus className="h-4 w-4" />
              Nova Meta
            </button>
          )}
        </div>
      </section>

      {view === 'metas' ? (
        <GoalsGridView
          items={goalsWithProgress}
          currency={currency}
          canManage={can('goals.manage')}
          onBack={() => setView('overview')}
          onOpenGoal={(g) => setDetailGoalId(g.id)}
          onCreate={openCreate}
        />
      ) : dataset.goals.length === 0 ? (
        <section className={`${CARD} p-5`}>
          <EmptyState
            title="Nenhuma meta configurada"
            description="Crie metas de recrutamento, activação, indicações ou vendas para acompanhar o cumprimento em tempo real."
            actionLabel={can('goals.manage') ? 'Criar Primeira Meta' : undefined}
            onAction={can('goals.manage') ? openCreate : undefined}
          />
        </section>
      ) : (
        /* Bento grid 3 colunas — layout exacto do OverviewView */
        <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-[1.06fr_1.06fr_0.98fr] xl:gap-[18px]">
          {/* ============ COLUNA 1 ============ */}
          <div className="order-2 flex flex-col gap-4 md:col-span-2 md:order-1 lg:col-span-1">
            {/* Foco de Hoje — padrão "Today's Focus" */}
            <section className={`${CARD} flex flex-1 flex-col p-4 xl:p-5`}>
              <div className="mb-5 flex items-center justify-between gap-2">
                <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#171A2B]">Foco de Hoje</h2>
                <div className="flex items-center gap-0.5">
                  {dayOffset !== 0 && (
                    <button
                      type="button"
                      onClick={() => cycleDay(-1)}
                      aria-label="Dia anterior"
                      className="cursor-pointer rounded-lg p-1 text-[#6E7387] transition-colors hover:bg-[#F3F4FA] hover:text-[#171A2B]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => cycleDay(1)}
                    className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-1 text-[12.5px] font-medium text-[#555A70] transition-colors hover:bg-[#F4F5FA] hover:text-[#171A2B]"
                  >
                    <span>{focusDayLabel}</span>
                    <ChevronRight className="h-3.5 w-3.5 text-[#7A7F95]" />
                  </button>
                </div>
              </div>

              {focusTasks.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                  <p className="text-[13.5px] text-[#7A7F95]">Sem tarefas planeadas para este dia.</p>
                  <button
                    type="button"
                    onClick={() => setActiveModule('tasks')}
                    className="mt-2 cursor-pointer text-[13px] font-semibold text-[#5250E4] hover:underline"
                  >
                    Abrir Tarefas
                  </button>
                </div>
              ) : (
                <div className="relative flex flex-1 flex-col justify-between py-1">
                  <div className="absolute bottom-4 left-[58.5px] top-4 w-[1.5px] bg-[#ECEDF6]" aria-hidden="true" />
                  <div className="flex flex-1 flex-col justify-between gap-2.5">
                    {focusTasks.map((task) => {
                      const isDone = task.status === 'concluida';
                      const contact = contactName(task.contactId);
                      return (
                        <div key={task.id} className="relative flex min-h-[48px] items-center gap-4">
                          <span className="w-[43px] shrink-0 text-[12.5px] font-medium tabular-nums text-[#5E6379]">
                            {task.dueTime || '—'}
                          </span>
                          <span
                            className="relative z-10 h-[10.5px] w-[10.5px] shrink-0 rounded-full ring-[4px] ring-white"
                            style={{ backgroundColor: isDone ? '#C4C8DA' : PRIORITY_DOT[task.priority] }}
                          />
                          <div className="min-w-0 flex-1">
                            <div
                              className={`truncate text-[14.5px] font-semibold transition-colors ${
                                isDone ? 'text-[#8E93A8] line-through' : 'text-[#171A2B]'
                              }`}
                            >
                              {task.title}
                            </div>
                            <div className="truncate text-[12px] text-[#7D8298]">
                              {TASK_TYPE_LABELS[task.taskType]}
                              {contact ? ` · ${contact}` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleTaskDone(task)}
                            aria-label={isDone ? `Reabrir ${task.title}` : `Concluir ${task.title}`}
                            className={`mr-1.5 flex h-[22px] w-[22px] shrink-0 cursor-pointer items-center justify-center rounded-full transition-all ${
                              isDone
                                ? 'border border-[#5CC8B0] bg-[#5CC8B0] text-white'
                                : 'border-[1.6px] border-[#D2D6E6] bg-white hover:border-[#8C83EC]'
                            }`}
                          >
                            {isDone && <CheckCircle2 className="h-3 w-3" />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* Registos recentes — padrão "Recent Documents" */}
            <section className={`${CARD} flex shrink-0 flex-col p-4 xl:p-5`}>
              <div className="mb-3.5 flex items-center justify-between gap-2">
                <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[#171A2B]">Registos recentes</h2>
                <button
                  type="button"
                  onClick={() => setActiveModule('interactions')}
                  className="cursor-pointer whitespace-nowrap text-[12px] font-semibold text-[#5250E4] transition-colors hover:underline"
                >
                  Ver todas
                </button>
              </div>

              <div className="relative flex flex-1 flex-col justify-center space-y-2.5">
                {recentLogs.length === 0 ? (
                  <p className="py-4 text-center text-[12.5px] text-[#7A7F95]">Sem comunicações registadas.</p>
                ) : (
                  recentLogs.map((log: CommunicationLog) => {
                    const who = contactName(log.contactId) ?? 'Contactos';
                    return (
                      <div
                        key={log.id}
                        className="group relative flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-[#F7F8FC]"
                      >
                        <button
                          type="button"
                          onClick={() => setActiveModule('interactions')}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                        >
                          <ChannelTile channel={log.channel} />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[13.5px] font-semibold text-[#171A2B] transition-colors group-hover:text-[#5250E4]">
                              {log.subject || log.summary || 'Comunicação'}
                            </div>
                            <div className="mt-0.5 truncate text-[11.5px] text-[#7D8298]">
                              {who} · {log.channel} · {timeAgo(log.occurredAt)}
                            </div>
                          </div>
                        </button>
                        <PersonAvatar name={who} />
                        <div className="relative shrink-0">
                          <button
                            type="button"
                            aria-label={`Acções para ${log.subject || 'registo'}`}
                            aria-expanded={docMenuId === log.id}
                            onClick={() => setDocMenuId(docMenuId === log.id ? null : log.id)}
                            className="cursor-pointer rounded-lg p-1.5 text-[#7D8298] transition-colors hover:bg-[#ECEEF7] hover:text-[#171A2B]"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                          {docMenuId === log.id && (
                            <>
                              <span aria-hidden="true" className="fixed inset-0 z-10" onClick={() => setDocMenuId(null)} />
                              <div className="absolute right-0 top-[32px] z-20 w-[160px] rounded-xl border border-[#E6E8F2] bg-white p-1.5 shadow-lg">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDocMenuId(null);
                                    setActiveModule('interactions');
                                  }}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-[#353950] transition-colors hover:bg-[#F4F5FA]"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  <span>Ver interacções</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDocMenuId(null);
                                    setActiveModule('interactions');
                                  }}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-[#353950] transition-colors hover:bg-[#F4F5FA]"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>Registar follow-up</span>
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>

          {/* ============ COLUNA 2 ============ */}
          <div className="order-1 flex flex-col gap-4 md:order-2">
            {/* Indicadores — padrão "Habit Tracker" */}
            <section className={`${CARD} shrink-0 p-4 xl:p-5`}>
              <div className="mb-3.5 flex items-center justify-between gap-2">
                <h2 className="text-[15.5px] font-bold tracking-[-0.015em] text-[#171A2B] xl:text-[16px]">
                  Indicadores
                </h2>
                <button
                  type="button"
                  onClick={scrollToList}
                  className="cursor-pointer whitespace-nowrap text-[12px] font-semibold text-[#5250E4] transition-colors hover:underline"
                >
                  Ver metas
                </button>
              </div>
              {kpis.total === 0 ? (
                <p className="py-4 text-center text-[12.5px] text-[#7A7F95]">Sem metas neste âmbito.</p>
              ) : (
                <div className="grid grid-cols-4 gap-1.5 pt-0.5 xl:gap-2">
                  {ringStats.map((k) => (
                    <button
                      key={k.label}
                      type="button"
                      onClick={scrollToList}
                      className="group flex min-w-0 cursor-pointer flex-col items-center rounded-2xl py-0.5 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5250E4] active:scale-95"
                      title={`Ver metas ${k.label.toLowerCase()}`}
                    >
                      <NovaRing percent={k.percent} color={k.color} size={56} stroke={5.5}>
                        <k.icon className="h-4 w-4" style={{ color: k.color }} />
                      </NovaRing>
                      <div className="mt-1.5 text-[12px] font-bold tabular-nums leading-tight text-[#171A2B]">{k.value}</div>
                      <div className="mt-0.5 max-w-full truncate text-[10.5px] font-medium text-[#70758B]">{k.label}</div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Metas — padrão "Upcoming Goals" */}
            <section id="metas-lista" className={`${CARD} flex flex-1 scroll-mt-4 flex-col p-4 xl:p-5`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[#171A2B]">Metas</h2>
                  <span className="text-xs text-[#7A7F95]">{filteredGoals.length}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setView('metas')}
                  className="cursor-pointer whitespace-nowrap text-[12px] font-semibold text-[#5250E4] transition-colors hover:underline"
                >
                  Ver todas em cartões
                </button>
              </div>

              {filteredGoals.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-[#7A7F95]">
                  Nenhuma meta configurada — crie a primeira para começar a acompanhar.
                </p>
              ) : (
                <div className="flex flex-col justify-between gap-1">
                  {filteredGoals.map(({ goal, progress }) => {
                    const scope = SCOPE_META[goal.scope];
                    const ScopeIcon = scope.icon;
                    const dueLabel = progress.achieved
                      ? `Concluída ${formatDatePT(goal.periodEnd)}`
                      : goal.periodEnd
                        ? `até ${formatDatePT(goal.periodEnd)}`
                        : 'Sem prazo';
                    return (
                      <button
                        key={goal.id}
                        type="button"
                        onClick={() => setDetailGoalId(goal.id)}
                        className="group flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-1 py-2 text-left transition-colors hover:bg-[#F8F9FD] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5250E4] xl:gap-3"
                      >
                        <span
                          className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 xl:h-[40px] xl:w-[40px]"
                          style={{ backgroundColor: scope.tileBg, color: scope.iconColor }}
                        >
                          <ScopeIcon className="h-[18px] w-[18px]" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-[13px] font-semibold text-[#171A2B] transition-colors group-hover:text-[#5250E4] xl:text-[13.5px]">
                              {goal.title}
                            </span>
                            <span
                              className="shrink-0 rounded-full px-1.5 py-px text-[9px] font-bold"
                              style={{ backgroundColor: `${HEALTH_COLOR[progress.health]}1A`, color: HEALTH_COLOR[progress.health] }}
                            >
                              {GOAL_HEALTH_META[progress.health].label}
                            </span>
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-[#7A7F95]">
                            {scope.label} · {GOAL_METRIC_LABELS[goal.metricKey]}
                          </span>
                          <span className="mt-1.5 flex items-center gap-2.5">
                            <span className="h-[5.5px] min-w-[40px] flex-1 overflow-hidden rounded-full bg-[#ECEEF6]">
                              <span
                                className="block h-full rounded-full transition-all duration-300"
                                style={{ width: `${progress.progressPercent}%`, backgroundColor: HEALTH_COLOR[progress.health] }}
                              />
                            </span>
                            <span className="w-[28px] shrink-0 text-right text-[11px] font-medium tabular-nums text-[#5E6379]">
                              {progress.progressPercent}%
                            </span>
                            <span className="shrink-0 whitespace-nowrap text-[10.5px] text-[#83889E]">{dueLabel}</span>
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#C4CAD4] transition-all group-hover:translate-x-0.5 group-hover:text-[#5250E4]" />
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Esta semana — padrão "This Week" */}
            <section className={`${CARD} flex shrink-0 flex-col justify-between p-4 xl:p-5`}>
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[#171A2B]">Esta semana</h2>
                  <p className="mt-0.5 text-[11px] text-[#7D8298]">contribuições registadas</p>
                </div>
                <div className="text-right">
                  <div className="text-[17px] font-bold leading-tight tabular-nums text-[#171A2B]">{last7.total}</div>
                  <div className="text-[11px] text-[#7D8298]">registos</div>
                </div>
              </div>
              {last7.total === 0 ? (
                <p className="py-4 text-center text-[12.5px] text-[#7A7F95]">
                  Sem contribuições nos últimos 7 dias.
                </p>
              ) : (
                <div className="grid h-[104px] grid-cols-7 items-end gap-2 pt-6">
                  {last7.days.map((d) => {
                    const heightPct = d.count > 0 ? Math.max(14, Math.round((d.count / Math.max(last7.max, 1)) * 100)) : 6;
                    const isMax = last7.max > 0 && d.count === last7.max;
                    return (
                      <div key={d.iso} className="group relative flex h-full flex-col items-center justify-end">
                        {isMax && (
                          <span className="absolute -top-5 whitespace-nowrap rounded-md bg-[#F1EEFE] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#5C53D8]">
                            {d.label} · {d.count}
                          </span>
                        )}
                        <div
                          title={`${d.label}: ${d.count} registos`}
                          style={{ height: `${heightPct}%` }}
                          className={`w-full max-w-[24px] rounded-t-md rounded-b-[3px] transition-colors ${
                            isMax ? 'bg-[#A495F5]' : 'bg-[#E2DEFC] group-hover:bg-[#C6BEFA]'
                          }`}
                        />
                        <span className="mt-2 text-[10.5px] font-medium text-[#7A7F95]">{d.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* ============ COLUNA 3 ============ */}
          <div className="order-3 flex flex-col gap-4">
            {/* Desempenho comercial — padrão "Finances" */}
            <section className={`${CARD} flex shrink-0 flex-col p-4 xl:p-5`}>
              <div className="mb-3.5 flex items-center justify-between gap-2">
                <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[#171A2B]">Desempenho comercial</h2>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setPeriodMenuOpen((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[12px] font-medium text-[#5E6379] transition-colors hover:bg-[#F3F4FA] hover:text-[#171A2B]"
                  >
                    <span>{periodScope === 'mes' ? 'Este mês' : periodScope === 'trimestre' ? 'Este trimestre' : 'Todo o período'}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-[#7A7F95]" />
                  </button>
                  {periodMenuOpen && (
                    <>
                      <span aria-hidden="true" className="fixed inset-0 z-10" onClick={() => setPeriodMenuOpen(false)} />
                      <div className="absolute right-0 top-[30px] z-20 w-[150px] rounded-xl border border-[#E6E8F2] bg-white p-1 shadow-lg">
                        {(
                          [
                            ['mes', 'Este mês'],
                            ['trimestre', 'Este trimestre'],
                            ['todos', 'Todo o período'],
                          ] as const
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setPeriodScope(key);
                              setPeriodMenuOpen(false);
                            }}
                            className={`w-full cursor-pointer rounded-lg px-2.5 py-2 text-left text-[12px] transition-colors ${
                              key === periodScope
                                ? 'bg-[#ECEAFD] font-semibold text-[#5250E4]'
                                : 'text-[#42465B] hover:bg-[#F5F6FB]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[27px] font-bold leading-tight tabular-nums tracking-[-0.025em] text-[#171A2B]">
                    {formatCompactCurrency(periodSales.volume, currency)}
                  </div>
                  <div className="mt-0.5 text-[12.5px] tabular-nums text-[#787D93]">
                    {periodSales.count} vendas
                    {volumeTarget > 0 ? ` · de ${formatCompactCurrency(volumeTarget, currency)} em metas de volume` : ''}
                  </div>
                </div>
                <FinanceDonut spent={periodSales.volume} budget={volumeTarget} />
              </div>

              {periodSales.products.length === 0 ? (
                <p className="py-2 text-center text-[12.5px] text-[#7A7F95]">
                  Sem vendas neste período — registe vendas para ver o ranking de produtos.
                </p>
              ) : (
                <div className="space-y-2">
                  {periodSales.products.map((p) => (
                    <div key={p.label} className="flex items-center justify-between text-[12.5px]">
                      <span className="flex min-w-0 items-center gap-2 text-[#464B62]">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                        <span className="truncate">{p.label}</span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-[#171A2B]">
                        {formatCompactCurrency(p.amount, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Recomendações — padrão "AI Recommendations" */}
            <section className={`${CARD} flex flex-1 flex-col justify-between p-4 xl:p-5`}>
              <div className="mb-3.5 flex items-center gap-2">
                <Sparkles className="h-[17px] w-[17px] text-[#554EE4]" />
                <h2 className="text-[15px] font-bold tracking-[-0.015em] text-[#171A2B] xl:text-[15.5px]">
                  Recomendações
                </h2>
              </div>
              <div className="flex flex-1 flex-col justify-center space-y-2.5">
                {recommendations.map((rec) => (
                  <button
                    key={rec.key}
                    type="button"
                    onClick={() => (rec.goalId ? focusGoal(rec.goalId) : openCreate())}
                    className="group flex w-full cursor-pointer items-center gap-2.5 rounded-[14px] bg-[#F8F9FD] p-2.5 text-left transition-colors hover:bg-[#F1F2FC] xl:gap-3"
                  >
                    <span
                      className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl xl:h-9 xl:w-9"
                      style={{ backgroundColor: rec.tileBg, color: rec.iconColor }}
                    >
                      <rec.icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold leading-snug text-[#171A2B]">
                        {rec.title}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-[#7A7F95]">{rec.sub}</span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#959AB0] transition-all group-hover:translate-x-0.5 group-hover:text-[#5250E4]" />
                  </button>
                ))}
              </div>
            </section>

            {/* Saúde — padrão "Wellness" */}
            <section className={`${CARD} flex shrink-0 flex-col p-4 xl:p-5`}>
              <div className="mb-3.5 flex items-center justify-between gap-2">
                <h2 className="text-[15.5px] font-bold tracking-[-0.015em] text-[#171A2B] xl:text-[16px]">
                  Saúde das metas
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAllHealth((v) => !v)}
                  className="cursor-pointer whitespace-nowrap text-[12px] font-semibold text-[#5250E4] transition-colors hover:underline"
                >
                  {showAllHealth ? 'Ocultar' : 'Details'}
                </button>
              </div>
              {goalsWithProgress.length === 0 ? (
                <p className="py-4 text-center text-[12.5px] text-[#7A7F95]">Sem metas neste âmbito.</p>
              ) : (
                <div className="flex items-center gap-3 xl:gap-4">
                  <ScoreRing score={Math.round((withoutRisk / goalsWithProgress.length) * 100)} label="sem risco" size={78} />
                  <div className="min-w-0 flex-1 space-y-2">
                    {healthBreakdown.map(({ health, count }) => (
                      <div key={health}>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="truncate font-medium text-[#5A5F75]">{GOAL_HEALTH_META[health].label}</span>
                          <span className="shrink-0 font-bold tabular-nums text-[#171A2B]">{count}</span>
                        </div>
                        <div className="mt-1 h-[5.5px] w-full overflow-hidden rounded-full bg-[#ECEEF6]">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${goalsWithProgress.length ? Math.round((count / goalsWithProgress.length) * 100) : 0}%`,
                              backgroundColor: HEALTH_COLOR[health],
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {goalsWithProgress.length > 0 && (
                <p className="mt-3 border-t border-[#F1F3F7] pt-2.5 text-[11px] text-[#9CA3AF]">
                  {withoutRisk} de {goalsWithProgress.length} metas sem risco de incumprimento.
                </p>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Modal Nova/Editar Meta */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingGoal ? `Editar Meta — ${editingGoal.title}` : 'Definir Nova Meta Comercial'}
        wide
      >
        <form className="space-y-4" onSubmit={submitForm}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FieldLabel required>Título da meta</FieldLabel>
              <input
                required
                className={inputClassName}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Ex: 5 parceiros activados no Q1"
              />
            </div>
            <div>
              <FieldLabel required>Indicador medido automaticamente</FieldLabel>
              <select
                className={inputClassName}
                value={form.metricKey}
                onChange={(e) => setForm({ ...form, metricKey: e.target.value as GoalMetricKey })}
              >
                {(Object.keys(GOAL_METRIC_LABELS) as GoalMetricKey[]).map((k) => (
                  <option key={k} value={k}>
                    {GOAL_METRIC_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel required>Âmbito</FieldLabel>
              <select
                className={inputClassName}
                value={form.scope}
                onChange={(e) => setForm({ ...form, scope: e.target.value as GoalScope })}
              >
                {(Object.keys(SCOPE_META) as GoalScope[]).map((sc) => (
                  <option key={sc} value={sc}>
                    {SCOPE_META[sc].label}
                  </option>
                ))}
              </select>
            </div>

            {form.scope === 'individual' && (
              <>
                <div>
                  <FieldLabel>Colaborador responsável</FieldLabel>
                  <select
                    className={inputClassName}
                    value={form.ownerMemberId}
                    onChange={(e) => setForm({ ...form, ownerMemberId: e.target.value, partnerContactId: '' })}
                  >
                    <option value="">Nenhum (ou seleccione parceiro)</option>
                    {dataset.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <FieldLabel>Ou Parceiro específico</FieldLabel>
                  <select
                    className={inputClassName}
                    value={form.partnerContactId}
                    onChange={(e) => setForm({ ...form, partnerContactId: e.target.value })}
                  >
                    <option value="">Nenhum</option>
                    {partnerContacts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {form.scope === 'equipa' && (
              <div className="sm:col-span-2">
                <FieldLabel>Nome da equipa</FieldLabel>
                <input
                  className={inputClassName}
                  value={form.teamName}
                  onChange={(e) => setForm({ ...form, teamName: e.target.value })}
                  placeholder="Ex: Equipa Comercial Luanda"
                />
              </div>
            )}

            <div>
              <FieldLabel required>Valor alvo</FieldLabel>
              <input
                required
                type="number"
                min="1"
                step="any"
                className={inputClassName}
                value={form.targetValue}
                onChange={(e) => setForm({ ...form, targetValue: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <FieldLabel required>Início</FieldLabel>
                <input
                  required
                  type="date"
                  className={inputClassName}
                  value={form.periodStart}
                  onChange={(e) => setForm({ ...form, periodStart: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel required>Fim</FieldLabel>
                <input
                  required
                  type="date"
                  className={inputClassName}
                  value={form.periodEnd}
                  onChange={(e) => setForm({ ...form, periodEnd: e.target.value })}
                />
              </div>
            </div>
          </div>
          <div>
            <FieldLabel>Observações</FieldLabel>
            <textarea
              rows={2}
              className={inputClassName}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          {editingGoal && (
            <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3">
              <FieldLabel required>Motivo da alteração</FieldLabel>
              <textarea
                required
                rows={2}
                className={inputClassName}
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="Ex: Ajuste do alvo face ao novo contrato com a equipa; correcção de datas; meta revista pela direcção…"
              />
              <p className="mt-1 text-[11px] text-[#92400E]">
                Todas as alterações a metas são registadas na auditoria com o motivo indicado.
              </p>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <GhostButton onClick={() => setModalOpen(false)}>Cancelar</GhostButton>
            <PrimaryButton type="submit">{editingGoal ? 'Guardar Alterações' : 'Criar Meta'}</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Modal de detalhes da meta — gráficos, saúde e ritmo necessário */}
      {(() => {
        const entry = detailGoalId ? goalsWithProgress.find((g) => g.goal.id === detailGoalId) : null;
        if (!entry) return null;
        return (
          <GoalDetailModal
            goal={entry.goal}
            progress={entry.progress}
            dataset={dataset}
            canManage={can('goals.manage')}
            onClose={() => setDetailGoalId(null)}
            onEdit={() => {
              const g = entry.goal;
              setDetailGoalId(null);
              openEdit(g);
            }}
            onDelete={() => {
              const g = entry.goal;
              setDetailGoalId(null);
              void deleteGoal(g.id);
              notify('success', `Meta "${g.title}" eliminada.`);
            }}
            onStatusChange={(status) => void updateGoal(entry.goal.id, { status })}
          />
        );
      })()}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Donut — padrão `FinanceDonut` do OverviewView                       */
/* ------------------------------------------------------------------ */

function FinanceDonut({ spent, budget }: { spent: number; budget: number }) {
  const size = 90;
  const stroke = 8.5;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : spent > 0 ? 100 : 0;
  const dashOffset = circ * (1 - pct / 100);

  return (
    <div className="relative flex h-[72px] w-[72px] shrink-0 items-center justify-center xl:h-[88px] xl:w-[88px]">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#ECEDF5" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={pct >= 100 ? '#E0655F' : '#65CBB2'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-[14.5px] font-bold tabular-nums text-[#171A2B] xl:text-[17px]">{pct}%</span>
      </div>
    </div>
  );
}
