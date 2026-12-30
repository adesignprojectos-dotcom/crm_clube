import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Pencil,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  GOAL_HEALTH_META,
  GOAL_METRIC_LABELS,
  type GoalContribution,
  type GoalHealth,
  type GoalProgressResult,
} from '../intelligence/engine';
import { formatCompactCurrency, formatCurrency, formatDatePT } from '../../lib/formatters';
import { Modal } from '../../components/ui/Primitives';
import type { CRMDataset, Goal, GoalMetricKey } from '../../types/crm';

const HEALTH_COLOR: Record<GoalHealth, string> = {
  no_ritmo: '#4EB89F',
  atencao: '#F5A623',
  risco: '#E0655F',
  atingida: '#5CC8B0',
  futura: '#64A8F5',
  expirada: '#9CA3AF',
  sem_prazo: '#9CA3AF',
};

const SCOPE_LABELS: Record<Goal['scope'], string> = {
  individual: 'Individual',
  equipa: 'Equipa',
  rede: 'Rede de Parceiros',
  global: 'Global do Negócio',
};

function fmt(metricKey: GoalMetricKey, val: number, currency?: string): string {
  if (metricKey === 'volume_vendas') return formatCurrency(val, currency);
  if (metricKey === 'taxa_conversao') return `${Math.round(val * 10) / 10}%`;
  return String(Math.round(val));
}

function fmtCompact(metricKey: GoalMetricKey, val: number, currency?: string): string {
  if (metricKey === 'volume_vendas') return formatCompactCurrency(val, currency);
  if (metricKey === 'taxa_conversao') return `${Math.round(val * 10) / 10} pp`;
  return String(Math.round(val));
}

/** Anel de progresso grande. */
function BigRing({ percent, color, size = 148 }: { percent: number; color: string; size?: number }) {
  const stroke = 11;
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
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[30px] font-bold leading-none tabular-nums tracking-[-0.02em] text-[#171A2B]">
          {percent}%
        </span>
        <span className="mt-1 text-[10px] font-medium text-[#70758B]">concluído</span>
      </div>
    </div>
  );
}

/** Gráfico SVG: realizado acumulado vs ritmo esperado linear. */
function PaceChart({
  goal,
  progress,
  currency,
}: {
  goal: Goal;
  progress: GoalProgressResult;
  currency?: string;
}) {
  const W = 320;
  const H = 110;
  const PAD = 6;

  const series = useMemo(() => {
    if (goal.metricKey === 'taxa_conversao') return [];
    const start = goal.periodStart?.slice(0, 10);
    const end = goal.periodEnd?.slice(0, 10);
    if (!start || !end) return [];
    const DAY = 86_400_000;
    const totalDays = Math.max(
      1,
      Math.round((new Date(`${end}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime()) / DAY) + 1
    );
    const step = Math.max(1, Math.ceil(totalDays / 48));
    const pts: { x: number; realizado: number; esperado: number }[] = [];
    let cum = 0;
    let ci = 0;
    const sorted = [...progress.contributions].sort((a, b) => (a.date < b.date ? -1 : 1));
    const maxVal = Math.max(progress.targetValue, cum, 1);
    for (let i = 0; i < totalDays; i += step) {
      const d = new Date(new Date(`${start}T00:00:00Z`).getTime() + i * DAY).toISOString().slice(0, 10);
      while (ci < sorted.length && sorted[ci].date <= d) {
        cum += sorted[ci].value;
        ci += 1;
      }
      pts.push({
        x: PAD + (i / Math.max(1, totalDays - 1)) * (W - PAD * 2),
        realizado: cum,
        esperado: (progress.targetValue * (i + 1)) / totalDays,
      });
    }
    return pts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goal.periodStart, goal.periodEnd, goal.metricKey, progress.contributions, progress.targetValue]);

  if (series.length < 2) return null;
  const maxY = Math.max(progress.targetValue, ...series.map((p) => p.realizado), 1) * 1.08;
  const y = (v: number) => H - PAD - (v / maxY) * (H - PAD * 2);
  const line = (key: 'realizado' | 'esperado') =>
    series.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ');
  const area = `${line('realizado')} L${series[series.length - 1].x.toFixed(1)},${H - PAD} L${series[0].x.toFixed(1)},${H - PAD} Z`;

  return (
    <div className="rounded-xl border border-[#EFF2F8] bg-white p-3">
      <div className="mb-2 flex items-center justify-between text-[11px]">
        <span className="font-semibold text-[#5E6379]">Realizado vs ritmo esperado</span>
        <span className="flex items-center gap-3 text-[10px] text-[#9CA3AF]">
          <span className="flex items-center gap-1">
            <span className="inline-block h-[3px] w-4 rounded bg-[#F5A623]" /> Esperado
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-[3px] w-4 rounded bg-[#5250E4]" /> Realizado
          </span>
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-[110px] w-full">
        <defs>
          <linearGradient id="paceFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5250E4" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#5250E4" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line
            key={f}
            x1={PAD}
            x2={W - PAD}
            y1={PAD + f * (H - PAD * 2)}
            y2={PAD + f * (H - PAD * 2)}
            stroke="#ECEDF6"
            strokeDasharray="3 4"
          />
        ))}
        <path d={area} fill="url(#paceFill)" />
        <path d={line('esperado')} fill="none" stroke="#F5A623" strokeWidth="1.6" strokeDasharray="5 4" />
        <path d={line('realizado')} fill="none" stroke="#5250E4" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <div className="mt-1 flex justify-between text-[9.5px] tabular-nums text-[#9CA3AF]">
        <span>{formatDatePT(goal.periodStart)}</span>
        <span>alvo {fmt(goal.metricKey, progress.targetValue, currency)}</span>
        <span>{formatDatePT(goal.periodEnd)}</span>
      </div>
    </div>
  );
}

export function GoalDetailModal({
  goal,
  progress,
  dataset,
  canManage,
  onClose,
  onEdit,
  onDelete,
  onStatusChange,
}: {
  goal: Goal;
  progress: GoalProgressResult;
  dataset: CRMDataset;
  canManage: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (status: 'activa' | 'concluida' | 'pausada') => void;
}) {
  const currency = dataset.workspace.currency;
  const health = progress.health;
  const healthColor = HEALTH_COLOR[health];

  const ownerName = goal.partnerContactId
    ? dataset.contacts.find((c) => c.id === goal.partnerContactId)?.fullName ?? null
    : goal.ownerMemberId
      ? dataset.members.find((m) => m.id === goal.ownerMemberId)?.fullName ?? null
      : goal.scope === 'equipa'
        ? goal.teamName
          ? `Equipa ${goal.teamName}`
          : null
        : null;

  /* Ritmo necessário por dia / semana / 15 dias */
  const daysRemaining = progress.daysRemaining;
  const pace = useMemo(() => {
    if (progress.achieved) return null;
    if (daysRemaining === null) return null;
    const remaining = Math.max(0, progress.remainingValue);
    const perDay = remaining / Math.max(1, daysRemaining);
    return { perDay, perWeek: perDay * 7, per15: perDay * 15, days: daysRemaining };
  }, [progress.achieved, progress.remainingValue, daysRemaining]);

  /* Estamos à frente ou atrasados face ao esperado? */
  const deltaPp = progress.timeElapsedPercent > 0 ? progress.progressPercent - progress.timeElapsedPercent : 0;
  const verdict = progress.achieved
    ? { label: 'Meta atingida', cls: 'bg-[#E4F7F1] text-[#1E9E7A]', icon: CheckCircle2 }
    : health === 'risco'
      ? { label: 'Em risco de incumprimento', cls: 'bg-[#FDECEC] text-[#D14338]', icon: AlertTriangle }
      : health === 'atencao'
        ? { label: 'Atenção — abaixo do ritmo', cls: 'bg-[#FEF6E4] text-[#B97E10]', icon: Clock }
        : health === 'no_ritmo'
          ? { label: 'No ritmo esperado', cls: 'bg-[#E4F7F1] text-[#1E9E7A]', icon: TrendingUp }
          : health === 'futura'
            ? { label: 'Por iniciar', cls: 'bg-[#E3F0FE] text-[#2B7CD3]', icon: Clock }
            : health === 'expirada'
              ? { label: 'Período terminado', cls: 'bg-[#F1F3F7] text-[#6B7280]', icon: Clock }
              : { label: 'Sem prazo definido', cls: 'bg-[#F1F3F7] text-[#6B7280]', icon: Clock };

  const contributionLabel = (c: GoalContribution): string => {
    const parts: string[] = [];
    if (goal.metricKey === 'vendas_concretizadas' || goal.metricKey === 'volume_vendas') {
      const sale = c.saleId ? dataset.sales.find((s) => s.id === c.saleId) : null;
      parts.push(sale ? `Venda ${sale.saleNumber}` : 'Venda');
    } else if (c.referralId) {
      const ref = dataset.referrals.find((r) => r.id === c.referralId);
      const client = ref ? dataset.contacts.find((ct) => ct.id === ref.clientContactId) : null;
      parts.push(client ? `Indicação de ${client.fullName}` : 'Indicação');
    } else if (goal.metricKey === 'clientes_indicados') {
      parts.push('Indicação');
    } else if (c.contactId) {
      const contact = dataset.contacts.find((ct) => ct.id === c.contactId);
      parts.push(contact ? contact.fullName : 'Parceiro');
    } else {
      parts.push(GOAL_METRIC_LABELS[goal.metricKey]);
    }
    const member = c.memberId ? dataset.members.find((m) => m.id === c.memberId) : null;
    if (member) parts.push(`por ${member.fullName}`);
    return parts.join(' · ');
  };

  const stat = (label: string, value: string) => (
    <div className="rounded-xl border border-[#EFF2F8] bg-[#F8F9FD] px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9CA3AF]">{label}</p>
      <p className="mt-0.5 text-[13px] font-bold tabular-nums text-[#171A2B]">{value}</p>
    </div>
  );

  return (
    <Modal open onClose={onClose} title={goal.title} wide>
      <div className="space-y-5">
        {/* Cabeçalho: âmbito + saúde + veredicto */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#F1F2FC] px-2.5 py-1 text-[11px] font-semibold text-[#5E6379]">
            {SCOPE_LABELS[goal.scope]}
          </span>
          <span
            className="rounded-full px-2.5 py-1 text-[11px] font-bold"
            style={{ backgroundColor: `${healthColor}1A`, color: healthColor }}
          >
            {GOAL_HEALTH_META[health].label}
          </span>
          <span className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${verdict.cls}`}>
            <verdict.icon className="h-3.5 w-3.5" />
            {verdict.label}
          </span>
        </div>

        {/* Progresso principal */}
        <div className="flex flex-col items-center gap-5 rounded-2xl border border-[#EFF2F8] bg-[#F8F9FD] p-5 sm:flex-row sm:items-center">
          <BigRing percent={progress.progressPercent} color={healthColor} />
          <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
            <p className="text-[15px] font-bold text-[#171A2B]">{GOAL_METRIC_LABELS[goal.metricKey]}</p>
            <p className="text-[13px] text-[#5E6379]">
              <span className="text-[17px] font-bold tabular-nums text-[#171A2B]">
                {fmt(goal.metricKey, progress.actualValue, currency)}
              </span>{' '}
              de{' '}
              <span className="font-semibold tabular-nums">{fmt(goal.metricKey, progress.targetValue, currency)}</span>
            </p>
            <p className="text-[12px] text-[#7A7F95]">
              {progress.achieved
                ? 'Objectivo cumprido — excelente trabalho.'
                : progress.remainingValue > 0
                  ? `Faltam ${fmt(goal.metricKey, progress.remainingValue, currency)} para atingir a meta.`
                  : ''}
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#ECEEF6]">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${progress.progressPercent}%`, backgroundColor: healthColor }}
              />
            </div>
            <p className="text-[11px] tabular-nums text-[#9CA3AF]">
              {progress.timeElapsedPercent}% do tempo decorrido
              {daysRemaining !== null &&
                (daysRemaining >= 0
                  ? ` · ${daysRemaining} dias restantes`
                  : ` · ${Math.abs(daysRemaining)} dias em atraso`)}
              {deltaPp !== 0 && !progress.achieved && (
                <span className={deltaPp > 0 ? ' font-semibold text-[#1E9E7A]' : ' font-semibold text-[#D14338]'}>
                  {' '}
                  · {deltaPp > 0 ? '+' : ''}
                  {deltaPp} pp {deltaPp > 0 ? 'à frente' : 'atrás'} do ritmo
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Ritmo necessário */}
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#5E6379]">
            Ritmo necessário para cumprir
          </p>
          {pace ? (
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Por dia', value: pace.perDay },
                { label: 'Por semana', value: pace.perWeek },
                { label: 'Por 15 dias', value: pace.per15 },
              ].map((p) => (
                <div key={p.label} className="rounded-xl border border-[#EFF2F8] bg-white px-3 py-3 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9CA3AF]">{p.label}</p>
                  <p className="mt-1 text-[15px] font-bold tabular-nums text-[#5250E4]">
                    {fmtCompact(goal.metricKey, p.value, currency)}
                  </p>
                  <p className="text-[9.5px] text-[#9CA3AF]">restantes em {pace.days}d</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-[#EFF2F8] bg-[#F8F9FD] px-3 py-3 text-[12px] text-[#7A7F95]">
              {progress.achieved
                ? 'Meta já atingida — não é necessário ritmo adicional.'
                : 'Sem data de fim definida — defina um prazo para calcular o ritmo necessário.'}
            </p>
          )}
        </div>

        {/* Gráfico realizado vs esperado */}
        <PaceChart goal={goal} progress={progress} currency={currency} />
        {goal.metricKey === 'taxa_conversao' && (
          <p className="-mt-3 text-[11px] text-[#9CA3AF]">
            Métrica percentual — o gráfico de ritmo aplica-se a indicadores de volume/contagem.
          </p>
        )}

        {/* Informações */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stat('Indicador', GOAL_METRIC_LABELS[goal.metricKey])}
          {stat('Âmbito', SCOPE_LABELS[goal.scope])}
          {stat('Responsável', ownerName ?? 'Âmbito global')}
          {stat('Estado', goal.status === 'activa' ? 'Activa' : goal.status === 'concluida' ? 'Concluída' : 'Pausada')}
          {stat('Início', formatDatePT(goal.periodStart))}
          {stat('Fim', formatDatePT(goal.periodEnd))}
          {stat('Esperado até hoje', fmtCompact(goal.metricKey, progress.expectedByNow, currency))}
          {stat('Realizado', fmtCompact(goal.metricKey, progress.actualValue, currency))}
        </div>
        {goal.notes && (
          <p className="rounded-xl border border-[#EFF2F8] bg-white px-3.5 py-2.5 text-[12.5px] text-[#5E6379]">
            {goal.notes}
          </p>
        )}

        {/* O que conta para a meta */}
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#5E6379]">
            O que conta para esta meta ({progress.contributions.length})
          </p>
          {progress.contributions.length === 0 ? (
            <p className="rounded-xl border border-[#EFF2F8] bg-[#F8F9FD] px-3.5 py-3 text-[12px] text-[#9CA3AF]">
              Sem registos neste período — novos parceiros, indicações e vendas contam automaticamente.
            </p>
          ) : (
            <ul className="max-h-44 divide-y divide-[#EFF2F8] overflow-y-auto rounded-xl border border-[#EFF2F8] bg-white px-3.5">
              {[...progress.contributions].reverse().slice(0, 15).map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 py-2 text-[12px] first:pt-2.5 last:pb-2.5">
                  <span className="flex min-w-0 items-center gap-1.5 truncate text-[#353950]">
                    <ChevronRight className="h-3 w-3 shrink-0 text-[#C4CAD4]" />
                    {contributionLabel(c)}
                  </span>
                  <span className="shrink-0 tabular-nums text-[#9CA3AF]">
                    {formatDatePT(c.date)}
                    {goal.metricKey === 'volume_vendas' ? ` · ${formatCurrency(c.value, currency)}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Acções */}
        {canManage && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFF2F8] pt-4">
          <select
            aria-label="Estado da meta"
            value={goal.status}
            onChange={(e) => onStatusChange(e.target.value as 'activa' | 'concluida' | 'pausada')}
            className="appearance-none rounded-full border border-[#E6E8F2] bg-white py-1.5 pl-3.5 pr-9 text-xs font-medium text-[#5E6379] focus:border-[#5250E4] focus:outline-none"
          >
            <option value="activa">Activa</option>
            <option value="concluida">Concluída</option>
            <option value="pausada">Pausada</option>
          </select>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#F3C6C4] bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#D14338] transition-colors hover:bg-[#FEF2F1]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Eliminar
            </button>
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#5250E4] px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#4442CC]"
            >
              <Pencil className="h-3.5 w-3.5" />
              Editar meta
            </button>
          </div>
        </div>
        )}
      </div>
    </Modal>
  );
}
