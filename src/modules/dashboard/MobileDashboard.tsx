import React from 'react';
import {
  Banknote,
  CheckSquare,
  ChevronRight,
  Clock3,
  Handshake,
  RefreshCw,
  Users,
} from 'lucide-react';
import { SegmentedTabs } from '../../components/ui/SegmentedTabs';
import { formatCurrency } from '../../lib/formatters';
import { GOAL_METRIC_LABELS } from '../intelligence/engine';
import type { AppModuleId, CRMDataset, Goal, IntelligenceRecommendation, PermissionKey } from '../../types/crm';
import {
  DeltaPill,
  FunnelBars,
  MiniRing,
  OpportunitySummaryChart,
  PaymentTracker,
  RecentLeadsList,
  Sparkline,
  StackedBreakdown,
  type DeltaTone,
  type OpportunityTimelinePoint,
  type PaymentRow,
  type RecentLeadItem,
  type StackItem,
} from './DashboardCharts';

/* ------------------------------------------------------------------ */
/* Tipos de entrada                                                     */
/* ------------------------------------------------------------------ */

export type HeroStat = {
  label: string;
  value: string;
  sub: string;
  delta?: { label: string; tone: DeltaTone };
  spark?: number[];
  sparkTone?: 'orange' | 'up' | 'down' | 'flat';
};

export type KpiTile = {
  label: string;
  value: string;
  sub: string;
  delta?: { label: string; tone: DeltaTone };
  badge?: string;
  spark?: number[];
  sparkTone?: 'orange' | 'up' | 'down' | 'flat';
  target: AppModuleId;
};

export type StripTile = {
  label: string;
  value: string;
  delta?: { label: string; tone: DeltaTone };
  target: AppModuleId;
};

export type AttentionItem = IntelligenceRecommendation & { isLivePreview: boolean };

export type GoalProgress = {
  achieved: boolean;
  progressPercent: number;
  actualValue: number;
};

export interface MobileDashboardProps {
  dataset: CRMDataset;
  fullName: string;
  workspaceName: string;
  roleLabel: string;
  currency: string;
  period: string;
  periodOptions: ReadonlyArray<{ id: string; label: string }>;
  onPeriodChange: (id: string) => void;
  activePeriodLabel: string;
  hero: HeroStat;
  conversionPercent: number | null;
  kpis: KpiTile[];
  stripItems: StripTile[];
  revenue: { data: OpportunityTimelinePoint[]; soldLabel: string; lostLabel: string; empty: boolean };
  attention: AttentionItem[];
  recentContacts: RecentLeadItem[];
  recentSales: PaymentRow[];
  funnel: Array<{ label: string; total: number }>;
  stageBreakdown: StackItem[];
  stageTotal: number;
  stageCount: number;
  goals: Array<{ goal: Goal; progress: GoalProgress }>;
  can: (permission: PermissionKey) => boolean;
  /** Seletor de visão contextual (em `<select>` nativo — melhor em touch). */
  canSwitchRoleView: boolean;
  roleView: string;
  roleOptions: ReadonlyArray<{ id: string; label: string }>;
  onRoleChange: (id: string) => void;
  canRefreshEngine: boolean;
  refreshing: boolean;
  onRefreshEngine: () => void;
  onNavigate: (module: AppModuleId) => void;
  onSelectContact: (id: string) => void;
  onOpenRecommendation: (item: AttentionItem) => void;
}

/* ------------------------------------------------------------------ */
/* Auxiliares                                                           */
/* ------------------------------------------------------------------ */

function greetingForHour(hour: number): string {
  if (hour < 12) return 'Bom dia';
  if (hour < 19) return 'Boa tarde';
  return 'Boa noite';
}

function todayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SCI';
  return (parts[0][0] + (parts[parts.length - 1][0] ?? '')).toUpperCase();
}

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-[#E8EBEF] bg-white p-4 shadow-sm ${className}`}>
      {children}
    </section>
  );
}

function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="mb-2.5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-sm font-bold leading-tight text-[#172B4D]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[11px] leading-snug text-[#6B778C]">{subtitle}</p>}
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-1 py-0.5 text-xs font-semibold text-[#F96326]"
        >
          {actionLabel}
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard mobile                                                     */
/* ------------------------------------------------------------------ */

export function MobileDashboard(props: MobileDashboardProps) {
  const {
    dataset,
    fullName,
    workspaceName,
    roleLabel,
    currency,
    period,
    periodOptions,
    onPeriodChange,
    activePeriodLabel,
    hero,
    conversionPercent,
    kpis,
    stripItems,
    revenue,
    attention,
    recentContacts,
    recentSales,
    funnel,
    stageBreakdown,
    stageTotal,
    stageCount,
    goals,
    can,
    canSwitchRoleView,
    roleView,
    roleOptions,
    onRoleChange,
    canRefreshEngine,
    refreshing,
    onRefreshEngine,
    onNavigate,
    onSelectContact,
    onOpenRecommendation,
  } = props;

  const now = new Date();
  const firstName = fullName.split(/\s+/)[0] || fullName;
  const dateLabel = now.toLocaleDateString('pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const allQuickActions: Array<{
    id: AppModuleId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    permission?: PermissionKey;
  }> = [
    { id: 'contacts', label: 'Contactos', icon: Users, permission: 'contacts.view' },
    { id: 'sales', label: 'Vendas', icon: Banknote, permission: 'sales.view' },
    { id: 'tasks', label: 'Tarefas', icon: CheckSquare, permission: 'contacts.view' },
    { id: 'attendance', label: 'Assiduidade', icon: Clock3, permission: 'attendance.view' },
  ];
  const quickActions = allQuickActions.filter((action) => !action.permission || can(action.permission));

  const today = todayISO();
  const todaysTasks = dataset.tasks.filter((task) => task.dueDate === today && task.status !== 'cancelada');
  const doneToday = todaysTasks.filter((task) => task.status === 'concluida').length;
  const todayPercent = todaysTasks.length > 0 ? Math.round((doneToday / todaysTasks.length) * 100) : 0;

  const attentionTop = attention.slice(0, 3);

  return (
    <div className="space-y-4 pb-2">
      {/* ---------------- Saudação ---------------- */}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium capitalize text-[#6B778C]">{dateLabel}</p>
          <h1 className="mt-0.5 truncate text-xl font-bold leading-tight text-[#172B4D]">
            {greetingForHour(now.getHours())}, {firstName}
          </h1>
          <p className="mt-0.5 truncate text-xs text-[#5E6C84]">
            {roleLabel} · {workspaceName}
          </p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#172B4D] text-sm font-bold text-white ring-2 ring-[#FFF1E8]">
          {initialsOf(fullName)}
        </span>
      </header>

      {/* ---------------- Visão contextual + motor ---------------- */}
      {(canSwitchRoleView || canRefreshEngine) && (
        <div className="flex items-center gap-2">
          {canSwitchRoleView && (
            <>
              <label className="sr-only" htmlFor="mobile-role-view">
                Visão do painel
              </label>
              <select
                id="mobile-role-view"
                value={roleView}
                onChange={(event) => onRoleChange(event.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-[#E8EBEF] bg-white px-3 py-2.5 text-xs font-semibold text-[#172B4D]"
              >
                {roleOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </>
          )}
          {canRefreshEngine && (
            <button
              type="button"
              onClick={onRefreshEngine}
              disabled={refreshing}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#F96326] px-3.5 py-2.5 text-xs font-semibold text-white transition-colors active:bg-[#E05218] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Analisar
            </button>
          )}
        </div>
      )}

      {/* ---------------- Hero: valor vendido ---------------- */}
      <section className="relative overflow-hidden rounded-2xl bg-[#172B4D] p-5 text-white shadow-md">
        <span className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-[#F96326]/25" aria-hidden="true" />
        <span className="pointer-events-none absolute -right-4 top-20 h-24 w-24 rounded-full bg-[#F96326]/10" aria-hidden="true" />
        <div className="relative flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">{hero.label}</p>
            <p className="mt-1.5 truncate text-[28px] font-bold leading-none tabular-nums">{hero.value}</p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {hero.delta && <DeltaPill delta={hero.delta} />}
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/90">
                {hero.sub}
              </span>
            </div>
          </div>
          {conversionPercent !== null && (
            <span className="shrink-0 rounded-xl bg-white p-2">
              <MiniRing percent={conversionPercent} size={58} />
            </span>
          )}
        </div>
        {hero.spark && hero.spark.length > 1 && (
          <div className="relative mt-4 overflow-hidden rounded-xl bg-white/5 px-3 py-2">
            <Sparkline data={hero.spark} tone={hero.sparkTone ?? 'up'} />
          </div>
        )}
      </section>

      {/* ---------------- Acções rápidas ---------------- */}
      <div className="grid grid-cols-4 gap-2.5">
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.id}
              type="button"
              onClick={() => onNavigate(action.id)}
              className="flex flex-col items-center gap-2 rounded-2xl border border-[#E8EBEF] bg-white px-1 py-3 shadow-sm transition-colors active:bg-[#F7F8FA]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF1E8] text-[#F96326]">
                <Icon className="h-5 w-5" />
              </span>
              <span className="w-full truncate text-center text-[11px] font-semibold text-[#172B4D]">
                {action.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* ---------------- Progresso do dia ---------------- */}
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B778C]">Hoje</p>
            <p className="mt-1 truncate text-sm font-bold text-[#172B4D]">Progresso do dia</p>
            <p className="mt-0.5 text-xs text-[#5E6C84]">
              {todaysTasks.length === 0
                ? 'Sem tarefas para hoje.'
                : `${doneToday} de ${todaysTasks.length} tarefas concluídas`}
            </p>
          </div>
          <MiniRing percent={todayPercent} size={54} color="#0F9D58" />
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EEF1F5]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#0F9D58] to-[#34D399] transition-all"
            style={{ width: `${todayPercent}%` }}
          />
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-[11px] text-[#6B778C]">
            {todaysTasks.length > 0 && todaysTasks.length - doneToday > 0
              ? `Faltam ${todaysTasks.length - doneToday} para fechar o dia`
              : 'Dia fechado — bom trabalho!'}
          </span>
          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="rounded-full bg-[#172B4D] px-4 py-2 text-xs font-semibold text-white active:bg-[#1E3A6A]"
          >
            Continuar
          </button>
        </div>
      </Card>

      {/* ---------------- KPIs 2×2 ---------------- */}
      <div className="grid grid-cols-2 gap-3">
        {kpis.slice(0, 4).map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => onNavigate(kpi.target)}
            className="rounded-2xl border border-[#E8EBEF] bg-white p-3.5 text-left shadow-sm transition-colors active:bg-[#F7F8FA]"
          >
            <span className="flex items-start justify-between gap-1.5">
              <span className="min-w-0 truncate text-[11px] font-semibold text-[#5E6C84]">{kpi.label}</span>
              {kpi.delta && <DeltaPill delta={kpi.delta} />}
            </span>
            <span className="mt-2 block truncate text-xl font-bold leading-tight tabular-nums text-[#172B4D]">
              {kpi.value}
            </span>
            <span className="mt-1 block truncate text-[11px] text-[#8993A4]">{kpi.sub}</span>
            {(kpi.spark || kpi.badge) && (
              <span className="mt-2 flex h-8 items-end justify-between gap-1">
                {kpi.badge && (
                  <span className="truncate rounded-full bg-[#FFF1E8] px-2 py-0.5 text-[10px] font-bold text-[#E05218]">
                    {kpi.badge}
                  </span>
                )}
                {kpi.spark && (
                  <span className="ml-auto shrink-0">
                    <Sparkline data={kpi.spark} tone={kpi.sparkTone ?? 'orange'} />
                  </span>
                )}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ---------------- Faixa de indicadores secundários ---------------- */}
      {stripItems.length > 0 && (
        <div className="-mx-4 overflow-x-auto px-4 pb-1">
          <div className="flex min-w-max gap-2.5">
            {stripItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.target)}
                className="min-w-[132px] flex-1 rounded-xl border border-[#E8EBEF] bg-white px-3 py-2.5 text-left shadow-sm"
              >
                <span className="block truncate text-[11px] font-medium text-[#6B778C]">{item.label}</span>
                <span className="mt-1 block truncate text-base font-bold tabular-nums text-[#172B4D]">
                  {item.value}
                </span>
                {item.delta && (
                  <span className="mt-1 block">
                    <DeltaPill delta={item.delta} />
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ---------------- Evolução de receita ---------------- */}
      <Card>
        <SectionHeader
          title="Evolução de Receita"
          subtitle={`Realizado vs cancelado · ${activePeriodLabel.toLowerCase()} (${currency})`}
        />
        <div className="-mx-1 mb-3 overflow-x-auto px-1 pb-1">
          <SegmentedTabs
            ariaLabel="Período do gráfico"
            options={periodOptions as ReadonlyArray<{ id: string; label: string }>}
            value={period}
            onChange={onPeriodChange}
            fill
          />
        </div>
        {revenue.empty ? (
          <p className="rounded-xl bg-[#F7F8FA] px-3 py-6 text-center text-xs text-[#6B778C]">
            Registe vendas para visualizar a evolução da receita.
          </p>
        ) : (
          <div className="h-52">
            <OpportunitySummaryChart
              data={revenue.data}
              formatValue={(value) => formatCurrency(value, currency)}
              compactAxis={(value) => String(Math.round(value / 1000)) + 'k'}
            />
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-[#FFF1E8] px-2.5 py-1 text-[11px] font-bold text-[#E05218]">
            {revenue.soldLabel} realizado
          </span>
          <span className="rounded-full bg-[#EEF1F5] px-2.5 py-1 text-[11px] font-bold text-[#172B4D]">
            {revenue.lostLabel} cancelado
          </span>
        </div>
      </Card>

      {/* ---------------- O que merece a tua atenção (card escuro) ---------------- */}
      <section className="rounded-2xl bg-[#172B4D] p-4 text-white shadow-md">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold leading-tight">O que merece a tua atenção?</h2>
            <p className="mt-0.5 text-[11px] leading-snug text-white/60">
              Prioridades detectadas pelo motor nativo.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('recommendations')}
            className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-1 py-0.5 text-xs font-semibold text-[#F96326]"
          >
            Ver todas
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {attentionTop.length === 0 ? (
          <p className="mt-3 rounded-xl bg-white/5 px-3 py-5 text-center text-xs text-white/70">
            Sem alertas críticos pendentes neste momento.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {attentionTop.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onOpenRecommendation(item)}
                  className="w-full rounded-xl bg-white/5 p-3 text-left transition-colors active:bg-white/10"
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        item.priority === 'alta'
                          ? 'bg-[#F96326] text-white'
                          : item.priority === 'media'
                            ? 'bg-white/15 text-white'
                            : 'bg-white/10 text-white/70'
                      }`}
                    >
                      {item.priority}
                    </span>
                    <span className="truncate text-[11px] capitalize text-white/50">{item.contextType}</span>
                  </span>
                  <span className="mt-1.5 block text-xs font-semibold leading-snug text-white">{item.title}</span>
                  <span className="mt-1 block line-clamp-2 text-[11px] leading-snug text-white/60">
                    {item.reason}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---------------- Metas activas ---------------- */}
      {goals.length > 0 && (
        <Card>
          <SectionHeader
            title="Metas activas em curso"
            actionLabel="Ver todas"
            onAction={() => onNavigate('goals')}
          />
          <div className="space-y-3">
            {goals.map(({ goal, progress }) => (
              <div key={goal.id}>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="min-w-0 truncate text-xs font-semibold text-[#172B4D]">{goal.title}</p>
                  <p className="shrink-0 text-xs font-bold tabular-nums text-[#172B4D]">
                    {progress.progressPercent}%
                  </p>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-[#6B778C]">
                  {GOAL_METRIC_LABELS[goal.metricKey]}
                </p>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EEF1F5]">
                  <div
                    className={`h-full rounded-full ${progress.achieved ? 'bg-[#0F9D58]' : 'bg-[#F96326]'}`}
                    style={{ width: `${Math.min(100, progress.progressPercent)}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums text-[#5E6C84]">
                  <span>
                    {goal.metricKey === 'volume_vendas'
                      ? formatCurrency(progress.actualValue, currency)
                      : goal.metricKey === 'taxa_conversao'
                        ? `${progress.actualValue}%`
                        : progress.actualValue}
                  </span>
                  <span className="font-semibold text-[#172B4D]">meta {goal.targetValue}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ---------------- Contactos recentes ---------------- */}
      <Card>
        <SectionHeader
          title="Contactos recentes"
          subtitle={`Últimos registos · ${activePeriodLabel.toLowerCase()}`}
          actionLabel="Ver todos"
          onAction={() => onNavigate('contacts')}
        />
        <RecentLeadsList items={recentContacts} onSelect={onSelectContact} />
      </Card>

      {/* ---------------- Vendas recentes ---------------- */}
      <Card>
        <SectionHeader
          title="Vendas & pagamentos"
          subtitle={`Transacções mais recentes · ${activePeriodLabel.toLowerCase()}`}
          actionLabel="Ver vendas"
          onAction={() => onNavigate('sales')}
        />
        <PaymentTracker rows={recentSales} />
      </Card>

      {/* ---------------- Mais análises ---------------- */}
      <Card>
        <SectionHeader title="Funil do Clube de Parceiros" subtitle="Do contacto à venda" />
        <FunnelBars items={funnel} />
      </Card>

      <Card>
        <SectionHeader
          title="Volume por estado de pagamento"
          subtitle={`${stageCount} registos no período`}
        />
        {stageTotal > 0 && (
          <p className="mb-2 text-lg font-bold tabular-nums text-[#172B4D]">
            {formatCurrency(stageTotal, currency)}
          </p>
        )}
        <StackedBreakdown items={stageBreakdown} formatValue={(value) => formatCurrency(value, currency)} />
      </Card>

      {/* ---------------- Atalho parceiros ---------------- */}
      {can('partners.view') && (
        <button
          type="button"
          onClick={() => onNavigate('partners')}
          className="flex w-full items-center gap-3 rounded-2xl border border-[#E8EBEF] bg-white p-4 text-left shadow-sm active:bg-[#F7F8FA]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF1E8] text-[#F96326]">
            <Handshake className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-[#172B4D]">Clube de Parceiros</span>
            <span className="block truncate text-[11px] text-[#6B778C]">
              Indicações, vendas originadas e comissões
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#8993A4]" />
        </button>
      )}

      {/* Ícone % mantido para o anel de conversão no hero */}
    </div>
  );
}
