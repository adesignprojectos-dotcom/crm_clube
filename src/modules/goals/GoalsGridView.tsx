import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  Globe,
  Handshake,
  LayoutGrid,
  List,
  Plus,
  Target,
  TrendingUp,
  User,
  Users,
} from 'lucide-react';
import {
  GOAL_HEALTH_META,
  GOAL_METRIC_LABELS,
  type GoalHealth,
  type GoalProgressResult,
} from '../intelligence/engine';
import { formatCompactCurrency, formatDatePT } from '../../lib/formatters';
import type { Goal, GoalScope } from '../../types/crm';

export interface GoalWithProgress {
  goal: Goal;
  progress: GoalProgressResult;
}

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
  futura: '#64A8F5',
  expirada: '#9CA3AF',
  sem_prazo: '#9CA3AF',
};

const CARD =
  'rounded-[18px] border border-[rgba(235,237,246,0.72)] bg-white shadow-[0_6px_24px_-10px_rgba(42,48,108,0.06),0_1px_3px_rgba(42,48,108,0.025)]';

function fmtMetric(metricKey: Goal['metricKey'], val: number, currency?: string): string {
  if (metricKey === 'volume_vendas') return formatCompactCurrency(val, currency);
  if (metricKey === 'taxa_conversao') return `${Math.round(val)}%`;
  return String(Math.round(val));
}

/** Anel SVG pequeno para o card. */
function MiniProgressRing({ percent, color, size = 92 }: { percent: number; color: string; size?: number }) {
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const pct = Math.min(1, Math.max(0, percent / 100));
  return (
    <div className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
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
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[20px] font-bold leading-none tabular-nums text-[#171A2B]">{percent}%</span>
        <span className="mt-0.5 text-[8.5px] font-medium text-[#9CA3AF]">sucesso</span>
      </div>
    </div>
  );
}

/** Chip de ritmo: à frente / no ritmo / atrasado. */
function PaceChip({ goal, progress }: { goal: Goal; progress: GoalProgressResult }) {
  if (progress.achieved) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#E4F7F1] px-2 py-0.5 text-[10px] font-bold text-[#1E9E7A]">
        <CheckCircle2 className="h-3 w-3" /> Atingida
      </span>
    );
  }
  if (progress.health === 'futura') {
    return <span className="rounded-full bg-[#E3F0FE] px-2 py-0.5 text-[10px] font-bold text-[#2B7CD3]">Por iniciar</span>;
  }
  if (progress.health === 'sem_prazo' || progress.health === 'expirada') {
    return <span className="rounded-full bg-[#F1F3F7] px-2 py-0.5 text-[10px] font-bold text-[#6B7280]">{GOAL_HEALTH_META[progress.health].label}</span>;
  }
  const delta = progress.progressPercent - progress.timeElapsedPercent;
  if (delta >= 10) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#E4F7F1] px-2 py-0.5 text-[10px] font-bold text-[#1E9E7A]">
        <TrendingUp className="h-3 w-3" /> +{delta}pp à frente
      </span>
    );
  }
  if (delta <= -10 || progress.health === 'risco') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FDECEC] px-2 py-0.5 text-[10px] font-bold text-[#D14338]">
        <AlertTriangle className="h-3 w-3" /> {delta}pp atrasado
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF6E4] px-2 py-0.5 text-[10px] font-bold text-[#B97E10]">
      <Clock className="h-3 w-3" /> No ritmo
    </span>
  );
}

export function GoalsGridView({
  items,
  currency,
  canManage,
  onBack,
  onOpenGoal,
  onCreate,
}: {
  items: GoalWithProgress[];
  currency: string;
  canManage: boolean;
  onBack: () => void;
  onOpenGoal: (goal: Goal) => void;
  onCreate: () => void;
}) {
  const [statusFilter, setStatusFilter] = useState<'activas' | 'atingidas' | 'pausadas' | 'todas'>('activas');
  const [scopeFilter, setScopeFilter] = useState<GoalScope | ''>('');
  const [viewMode, setViewMode] = useState<'cards' | 'lista'>('cards');

  const filtered = useMemo(() => {
    const list = items.filter(({ goal, progress }) => {
      if (scopeFilter && goal.scope !== scopeFilter) return false;
      if (statusFilter === 'activas' && goal.status !== 'activa') return false;
      if (statusFilter === 'pausadas' && goal.status !== 'activa') return false;
      if (statusFilter === 'atingidas' && !progress.achieved) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      const da = a.progress.daysRemaining ?? 9999;
      const db = b.progress.daysRemaining ?? 9999;
      if (da !== db) return da - db;
      return b.progress.progressPercent - a.progress.progressPercent;
    });
  }, [items, scopeFilter, statusFilter]);

  const statusCount = (key: typeof statusFilter) =>
    key === 'todas'
      ? items.length
      : key === 'activas'
        ? items.filter(({ goal }) => goal.status === 'activa').length
        : key === 'pausadas'
          ? items.filter(({ goal }) => goal.status !== 'activa').length
          : items.filter(({ progress }) => progress.achieved).length;

  const statusPills: { key: typeof statusFilter; label: string }[] = [
    { key: 'activas', label: 'Activas' },
    { key: 'atingidas', label: 'Atingidas' },
    { key: 'pausadas', label: 'Pausadas' },
    { key: 'todas', label: 'Todas' },
  ];

  const achievedCount = items.filter(({ progress }) => progress.achieved).length;
  const avgProgress = items.filter(({ goal }) => goal.status === 'activa').length
    ? Math.round(
        items
          .filter(({ goal }) => goal.status === 'activa')
          .reduce((s, { progress }) => s + progress.progressPercent, 0) /
          items.filter(({ goal }) => goal.status === 'activa').length
      )
    : 0;

  return (
    <div className="space-y-4 pb-6">
      {/* Topo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#E6E8F2] bg-white text-[#5E6379] transition-colors hover:bg-[#F4F5FA] hover:text-[#171A2B]"
            aria-label="Voltar à visão geral"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#171A2B]">Minhas metas</h1>
            <p className="text-[12.5px] text-[#7A7F95]">
              {items.length} metas · {achievedCount} atingidas · ritmo médio de {avgProgress}%
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-full bg-[#EDF0F7] p-1">
            <button
              type="button"
              aria-pressed={viewMode === 'cards'}
              onClick={() => setViewMode('cards')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'cards'
                  ? 'bg-white text-[#171A2B] shadow-[0_1px_2px_rgba(16,24,40,0.08)]'
                  : 'text-[#6B778C] hover:text-[#171A2B]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Cartões
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'lista'}
              onClick={() => setViewMode('lista')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'lista'
                  ? 'bg-white text-[#171A2B] shadow-[0_1px_2px_rgba(16,24,40,0.08)]'
                  : 'text-[#6B778C] hover:text-[#171A2B]'
              }`}
            >
              <List className="h-3.5 w-3.5" /> Lista
            </button>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={onCreate}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#5250E4] px-5 text-[13.5px] font-semibold text-white shadow-sm transition-colors hover:bg-[#4442CC]"
            >
              <Plus className="h-4 w-4" />
              Nova Meta
            </button>
          )}
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-full bg-[#EDF0F7] p-1">
          {statusPills.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={statusFilter === key}
              onClick={() => setStatusFilter(key)}
              className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === key
                  ? 'bg-white text-[#171A2B] shadow-[0_1px_2px_rgba(16,24,40,0.08)]'
                  : 'text-[#6B778C] hover:text-[#171A2B]'
              }`}
            >
              {label}{' '}
              <span className={`ml-0.5 text-[10px] ${statusFilter === key ? 'text-[#5250E4]' : 'text-[#9CA3AF]'}`}>
                ({statusCount(key)})
              </span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={scopeFilter === ''}
            onClick={() => setScopeFilter('')}
            className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
              scopeFilter === ''
                ? 'border-[#171A2B] bg-[#171A2B] text-white'
                : 'border-[#E6E8F2] bg-white text-[#5E6379] hover:border-[#D7DAE0] hover:text-[#171A2B]'
            }`}
          >
            Todos
          </button>
          {(Object.keys(SCOPE_META) as GoalScope[]).map((sc) => (
            <button
              key={sc}
              type="button"
              aria-pressed={scopeFilter === sc}
              onClick={() => setScopeFilter(sc)}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                scopeFilter === sc
                  ? 'border-[#171A2B] bg-[#171A2B] text-white'
                  : 'border-[#E6E8F2] bg-white text-[#5E6379] hover:border-[#D7DAE0] hover:text-[#171A2B]'
              }`}
            >
              {SCOPE_META[sc].label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <section className={`${CARD} p-8 text-center`}>
          <Target className="mx-auto h-8 w-8 text-[#C4CAD4]" />
          <p className="mt-3 text-[14px] font-semibold text-[#353950]">Nenhuma meta neste filtro</p>
          <p className="mt-1 text-[12.5px] text-[#7A7F95]">
            Ajuste os filtros ou crie uma nova meta para começar a acompanhar.
          </p>
          {canManage && (
            <button
              type="button"
              onClick={onCreate}
              className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#5250E4] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#4442CC]"
            >
              <Plus className="h-4 w-4" /> Criar meta
            </button>
          )}
        </section>
      ) : viewMode === 'cards' ? (
        /* ---------------- Vista Cartões ---------------- */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map(({ goal, progress }) => {
            const scope = SCOPE_META[goal.scope];
            const ScopeIcon = scope.icon;
            const healthColor = HEALTH_COLOR[progress.health];
            const dueLabel = progress.achieved
              ? `Concluída ${formatDatePT(goal.periodEnd)}`
              : goal.periodEnd
                ? `até ${formatDatePT(goal.periodEnd)}`
                : 'Sem prazo';
            return (
              <button
                key={goal.id}
                type="button"
                onClick={() => onOpenGoal(goal)}
                className={`${CARD} group flex cursor-pointer flex-col p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-10px_rgba(48,52,118,0.14)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5250E4]`}
              >
                {/* Topo: ícone âmbito + saúde + chevron */}
                <div className="flex items-start justify-between gap-3">
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{ backgroundColor: scope.tileBg, color: scope.iconColor }}
                  >
                    <ScopeIcon className="h-5 w-5" />
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{ backgroundColor: `${healthColor}1A`, color: healthColor }}
                    >
                      {GOAL_HEALTH_META[progress.health].label}
                    </span>
                    <ChevronRight className="h-4 w-4 text-[#C4CAD4] transition-all group-hover:translate-x-0.5 group-hover:text-[#5250E4]" />
                  </span>
                </div>

                {/* Título + âmbito */}
                <h3 className="mt-3 line-clamp-2 text-[15px] font-bold leading-snug text-[#171A2B] transition-colors group-hover:text-[#5250E4]">
                  {goal.title}
                </h3>
                <p className="mt-1 text-[11.5px] text-[#7A7F95]">
                  {scope.label} · {GOAL_METRIC_LABELS[goal.metricKey]}
                </p>

                {/* Progresso: anel + números */}
                <div className="mt-4 flex items-center gap-4">
                  <MiniProgressRing percent={progress.progressPercent} color={healthColor} />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-[12.5px] font-bold tabular-nums text-[#171A2B]">
                      {fmtMetric(goal.metricKey, progress.actualValue, currency)}
                      <span className="font-medium text-[#9CA3AF]">
                        {' '}
                        / {fmtMetric(goal.metricKey, progress.targetValue, currency)}
                      </span>
                    </p>
                    <div className="h-[6px] overflow-hidden rounded-full bg-[#ECEEF6]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${progress.progressPercent}%`, backgroundColor: healthColor }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <PaceChip goal={goal} progress={progress} />
                      <span className="shrink-0 text-[10.5px] font-medium tabular-nums text-[#83889E]">{dueLabel}</span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* ---------------- Vista Lista ---------------- */
        <section className={`${CARD} divide-y divide-[#F1F3F7] p-2`}>
          {filtered.map(({ goal, progress }) => {
            const scope = SCOPE_META[goal.scope];
            const ScopeIcon = scope.icon;
            const healthColor = HEALTH_COLOR[progress.health];
            return (
              <button
                key={goal.id}
                type="button"
                onClick={() => onOpenGoal(goal)}
                className="group flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-[#F8F9FD] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5250E4]"
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: scope.tileBg, color: scope.iconColor }}
                >
                  <ScopeIcon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-[13.5px] font-semibold text-[#171A2B] transition-colors group-hover:text-[#5250E4]">
                      {goal.title}
                    </span>
                    <PaceChip goal={goal} progress={progress} />
                  </span>
                  <span className="mt-1 flex items-center gap-2 text-[11px] text-[#7A7F95]">
                    <span>{scope.label}</span>
                    <span>·</span>
                    <span className="tabular-nums">
                      {fmtMetric(goal.metricKey, progress.actualValue, currency)} /{' '}
                      {fmtMetric(goal.metricKey, progress.targetValue, currency)}
                    </span>
                    <span>·</span>
                    <span>{progress.achieved ? `Concluída ${formatDatePT(goal.periodEnd)}` : goal.periodEnd ? `até ${formatDatePT(goal.periodEnd)}` : 'Sem prazo'}</span>
                  </span>
                  <span className="mt-1.5 flex items-center gap-2">
                    <span className="h-[5px] min-w-[60px] flex-1 overflow-hidden rounded-full bg-[#ECEEF6]">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${progress.progressPercent}%`, backgroundColor: healthColor }}
                      />
                    </span>
                    <span className="w-9 shrink-0 text-right text-[11px] font-bold tabular-nums text-[#171A2B]">
                      {progress.progressPercent}%
                    </span>
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#C4CAD4] transition-all group-hover:translate-x-0.5 group-hover:text-[#5250E4]" />
              </button>
            );
          })}
        </section>
      )}
    </div>
  );
}
