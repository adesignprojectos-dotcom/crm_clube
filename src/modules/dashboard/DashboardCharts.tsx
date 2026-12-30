import React, { useId, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronRight, Minus, TrendingDown, TrendingUp } from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Card wrapper — cabeçalho consistente inspirado nas referências      */
/* ------------------------------------------------------------------ */

export function ChartCard({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-[#E8EBEF] bg-white p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[#172B4D]">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-[#5E6C84]">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-44 items-center justify-center rounded-xl bg-[#F7F8FA] px-4 text-center text-xs text-[#6B778C]">
      {message}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Variação percentual vs período anterior (pill estilo Clientra)     */
/* ------------------------------------------------------------------ */

export type DeltaTone = 'up' | 'down' | 'flat';

export function percentDelta(current: number, previous: number): { label: string; tone: DeltaTone } {
  if (previous <= 0) {
    return current > 0 ? { label: 'Novo', tone: 'up' } : { label: '—', tone: 'flat' };
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { label: '0% vs ant.', tone: 'flat' };
  return { label: `${pct > 0 ? '+' : ''}${pct}% vs ant.`, tone: pct > 0 ? 'up' : 'down' };
}

export function DeltaPill({ delta }: { delta: { label: string; tone: DeltaTone } }) {
  const styles =
    delta.tone === 'up'
      ? 'bg-[#E6F7EE] text-[#0F7A43]'
      : delta.tone === 'down'
        ? 'bg-[#FDECEC] text-[#C81E1E]'
        : 'bg-[#EEF1F5] text-[#5E6C84]';
  const Icon = delta.tone === 'up' ? TrendingUp : delta.tone === 'down' ? TrendingDown : Minus;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${styles}`}>
      <Icon className="h-3 w-3" />
      {delta.label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Sparkline (KPI LemonLead)                                           */
/* ------------------------------------------------------------------ */

export function Sparkline({ data, tone = 'orange' }: { data: number[]; tone?: 'orange' | 'up' | 'down' | 'flat' }) {
  const gradId = useId().replace(/[:]/g, '');
  const { line, area } = useMemo(() => {
    if (data.length < 2) return { line: '', area: '' };
    const w = 120;
    const h = 36;
    const pad = 3;
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const pts = data.map((v, i) => {
      const x = pad + (i / (data.length - 1)) * (w - pad * 2);
      const y = h - pad - ((v - min) / range) * (h - pad * 2);
      return [x, y] as const;
    });
    const lineStr = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    return { line: lineStr, area: `${pad},${h} ${lineStr} ${w - pad},${h}` };
  }, [data]);

  if (data.length < 2 || !line) {
    return <div className="h-9 w-28 rounded bg-[#F7F8FA]" aria-hidden="true" />;
  }
  const color = tone === 'up' ? '#0F9D58' : tone === 'down' ? '#DC2626' : tone === 'flat' ? '#94A3B8' : '#F96326';
  const last = line.trim().split(' ').pop()?.split(',').map(Number) ?? [0, 0];
  return (
    <svg viewBox="0 0 120 36" className="h-9 w-28" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.28} />
          <stop offset="100%" stopColor={color} stopOpacity={0.02} />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#${gradId})`} />
      <polyline points={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={3} fill={color} stroke="#fff" strokeWidth={1.2} />
    </svg>
  );
}

/* Mini anel (donut Monex) para KPI de taxa */
export function MiniRing({
  percent,
  size = 56,
  color = '#F96326',
  showValue = true,
  icon,
}: {
  percent: number;
  size?: number;
  color?: string;
  showValue?: boolean;
  /** Ícone centrado no anel — padrão "Habit Tracker" da referência. */
  icon?: React.ReactNode;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EEF1F5" strokeWidth={7} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={7}
          strokeLinecap="round"
          strokeDasharray={`${(clamped / 100) * c} ${c}`}
        />
      </svg>
      {icon ? (
        <span className="absolute inset-0 flex items-center justify-center" style={{ color }}>
          {icon}
        </span>
      ) : (
        showValue && (
          <span className="absolute inset-0 flex items-center justify-center text-xs font-bold tabular-nums text-[#172B4D]">
            {Math.round(clamped)}%
          </span>
        )
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Resumo de Oportunidades — área dupla Vendido vs Perdido (Monex)     */
/* ------------------------------------------------------------------ */

export type OpportunityTimelinePoint = { label: string; vendido: number; perdido: number };

function OpportunityTooltip({ active, payload, label, formatValue }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-[#E8EBEF] bg-white px-3.5 py-3 shadow-lg">
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[#5E6C84]">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-xs tabular-nums text-[#252A34]">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.stroke }} />
          <span className="text-[#5E6C84]">{p.name}:</span>
          <strong className="font-semibold">{formatValue(Number(p.value || 0))}</strong>
        </p>
      ))}
    </div>
  );
}

export function OpportunitySummaryChart({
  data,
  formatValue,
  compactAxis,
}: {
  data: OpportunityTimelinePoint[];
  formatValue: (v: number) => string;
  compactAxis: (v: number) => string;
}) {
  return (
    <div>
      <div className="mb-3 flex items-center gap-5 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-[#252A34]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#F96326]" /> Vendido
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-[#252A34]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#172B4D]" /> Perdido
        </span>
      </div>
      <div className="h-60">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 8, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id="soldFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F96326" stopOpacity={0.32} />
                <stop offset="100%" stopColor="#F96326" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#EDF0F4" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#5E6C84' }}
              axisLine={false}
              tickLine={false}
              minTickGap={24}
              tickMargin={8}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#5E6C84' }}
              axisLine={false}
              tickLine={false}
              width={46}
              tickFormatter={(v: number) => compactAxis(Number(v))}
            />
            <Tooltip content={<OpportunityTooltip formatValue={formatValue} />} cursor={{ stroke: '#C1C7D0', strokeDasharray: '4 4' }} />
            <Area
              type="monotone"
              dataKey="vendido"
              name="Vendido"
              stroke="#F96326"
              strokeWidth={2.5}
              fill="url(#soldFill)"
              dot={false}
              activeDot={{ r: 5, fill: '#F96326', stroke: '#fff', strokeWidth: 2 }}
            />
            <Area
              type="monotone"
              dataKey="perdido"
              name="Perdido"
              stroke="#172B4D"
              strokeWidth={2}
              fill="transparent"
              dot={false}
              activeDot={{ r: 4, fill: '#172B4D', stroke: '#fff', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Funil — barras horizontais (Clientra Pipeline Overview)             */
/* ------------------------------------------------------------------ */

export function FunnelBars({ items }: { items: Array<{ label: string; total: number }> }) {
  const max = Math.max(0, ...items.map((i) => i.total));
  if (max === 0) return <EmptyChart message="Sem registos no funil para o período seleccionado." />;
  return (
    <div className="space-y-4">
      {items.map((item, idx) => {
        const prev = idx > 0 ? items[idx - 1].total : 0;
        const retention = idx > 0 && prev > 0 ? Math.round((item.total / prev) * 100) : null;
        const isLast = idx === items.length - 1;
        const pillClass =
          retention === null
            ? 'hidden'
            : retention > 100
              ? 'bg-[#EEF1F5] text-[#5E6C84]'
              : retention >= 50
                ? 'bg-[#E6F7EE] text-[#0F7A43]'
                : retention >= 25
                  ? 'bg-[#FEF3C7] text-[#92400E]'
                  : 'bg-[#FDECEC] text-[#C81E1E]';
        return (
          <div key={item.label}>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-[#172B4D]">{item.label}</span>
              <span className="flex shrink-0 items-center gap-1.5">
                {retention !== null && (
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${pillClass}`}>
                    {retention}%
                  </span>
                )}
                <span className="text-sm font-bold tabular-nums text-[#172B4D]">{item.total.toLocaleString('pt-PT')}</span>
              </span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#EEF1F5]" role="img" aria-label={`${item.label}: ${item.total}`}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(0, (item.total / max) * 100)}%`,
                  background: isLast
                    ? 'linear-gradient(90deg,#0F9D58,#34C77B)'
                    : 'linear-gradient(90deg,#F96326,#FF8A50)',
                }}
              />
            </div>
            {retention !== null && (
              <p className="mt-1 text-[10px] leading-none text-[#8993A4]">retenção vs etapa anterior</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Breakdown empilhado (LemonLead Revenue Breakdown)                   */
/* ------------------------------------------------------------------ */

export type StackItem = { label: string; color: string; value: number; count: number };

export function StackedBreakdown({
  items,
  formatValue,
}: {
  items: StackItem[];
  formatValue: (v: number) => string;
}) {
  const totalValue = items.reduce((s, i) => s + i.value, 0);
  const totalCount = items.reduce((s, i) => s + i.count, 0);
  if (totalCount === 0) return <EmptyChart message="Sem oportunidades abertas no pipeline actual." />;
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-[#EEF1F5]" role="img" aria-label="Distribuição do valor do pipeline por etapa">
        {items
          .filter((i) => i.value > 0)
          .map((item) => (
            <div
              key={item.label}
              title={`${item.label}: ${formatValue(item.value)}`}
              style={{ width: `${(item.value / totalValue) * 100}%`, background: item.color }}
              className="h-full"
            />
          ))}
      </div>
      <ul className="mt-4 divide-y divide-[#F1F3F6]">
        {items.map((item) => {
          const share = totalValue > 0 ? Math.round((item.value / totalValue) * 100) : 0;
          return (
            <li key={item.label} className="flex items-center justify-between gap-3 py-2.5">
              <span className="flex min-w-0 items-center gap-2 text-xs">
                <span className="h-2.5 w-2.5 shrink-0 rounded-[4px]" style={{ background: item.color }} />
                <span className="truncate font-medium text-[#252A34]">{item.label}</span>
                <span className="shrink-0 text-[#8993A4] tabular-nums">{item.count} {item.count === 1 ? 'opp.' : 'opps.'}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="text-sm font-bold tabular-nums text-[#172B4D]">{formatValue(item.value)}</span>
                <span className="ml-2 text-[11px] tabular-nums text-[#0F7A43]">{share}%</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Donut de canais com total ao centro (Monex)                         */
/* ------------------------------------------------------------------ */

export function ChannelDonut({
  data,
}: {
  data: Array<{ canal: string; total: number; color: string }>;
}) {
  const total = data.reduce((s, d) => s + d.total, 0);
  if (total === 0) return <EmptyChart message="Sem interacções registadas no período seleccionado." />;
  return (
    <div>
      <div className="relative mx-auto h-44 w-44">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="total" nameKey="canal" innerRadius={58} outerRadius={82} paddingAngle={3} cornerRadius={5} stroke="none">
              {data.map((d) => (
                <Cell key={d.canal} fill={d.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: any, name: any) => [`${Number(value).toLocaleString('pt-PT')} interacções`, name]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tabular-nums text-[#172B4D]">{total.toLocaleString('pt-PT')}</span>
          <span className="text-[11px] text-[#5E6C84]">interacções</span>
        </div>
      </div>
      <ul className="mt-4 space-y-2">
        {[...data]
          .sort((a, b) => b.total - a.total)
          .map((d) => (
            <li key={d.canal} className="flex items-center justify-between gap-3 text-xs">
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
                <span className="truncate font-medium capitalize text-[#252A34]">{d.canal}</span>
              </span>
              <span className="shrink-0 tabular-nums text-[#5E6C84]">
                <strong className="font-bold text-[#172B4D]">{d.total.toLocaleString('pt-PT')}</strong>
                {' · '}
                {Math.round((d.total / total) * 100)}%
              </span>
            </li>
          ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Gauge semicircular de leads por estado (Monex Lead by status)       */
/* ------------------------------------------------------------------ */

export type GaugeSegment = { label: string; value: number; color: string };

export function LeadStatusGauge({ segments }: { segments: GaugeSegment[] }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  const dominant = segments.reduce<GaugeSegment | null>((best, s) => (!best || s.value > best.value ? s : best), null);
  const [hovered, setHovered] = useState<GaugeSegment | null>(null);
  const TICKS = 36;
  if (total === 0) return <EmptyChart message="Sem leads registados no período seleccionado." />;

  const cumulative: Array<{ seg: GaugeSegment; from: number; to: number }> = [];
  let acc = 0;
  for (const seg of segments) {
    const share = seg.value / total;
    cumulative.push({ seg, from: acc, to: acc + share });
    acc += share;
  }
  const focus = hovered ?? dominant;
  const focusPct = focus ? Math.round((focus.value / total) * 100) : 0;

  return (
    <div>
      <div className="relative mx-auto max-w-[260px]" onMouseLeave={() => setHovered(null)}>
        <svg viewBox="0 0 200 118" className="w-full" role="img" aria-label={`Leads por estado: ${segments.map((s) => `${s.label} ${s.value}`).join(', ')}`}>
          {Array.from({ length: TICKS }).map((_, i) => {
            const pos = (i + 0.5) / TICKS;
            const seg = cumulative.find((c) => pos >= c.from && pos < c.to)?.seg;
            const angle = Math.PI - pos * Math.PI;
            const r1 = 66;
            const r2 = 84;
            const x1 = 100 + r1 * Math.cos(angle);
            const y1 = 100 - r1 * Math.sin(angle);
            const x2 = 100 + r2 * Math.cos(angle);
            const y2 = 100 - r2 * Math.sin(angle);
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={seg?.color ?? '#E8EBEF'}
                strokeWidth={4}
                strokeLinecap="round"
                opacity={seg ? (focus && seg.label !== focus.label ? 0.35 : 1) : 0.4}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 text-center">
          <p className="text-2xl font-bold tabular-nums text-[#172B4D]">{focusPct}%</p>
          <p className="text-[11px] font-medium text-[#5E6C84]">{focus?.label}</p>
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
        {segments
          .filter((s) => s.value > 0)
          .map((seg) => (
            <li
              key={seg.label}
              className="flex cursor-default items-center gap-1.5 text-[11px] text-[#5E6C84]"
              onMouseEnter={() => setHovered(seg)}
            >
              <span className="h-2 w-2 rounded-[3px]" style={{ background: seg.color }} />
              {seg.label}
              <strong className="font-semibold tabular-nums text-[#172B4D]">{seg.value}</strong>
            </li>
          ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Heatmap de actividade (LemonLead) — matriz [faixa horária][dia]     */
/* ------------------------------------------------------------------ */

const HEAT_COLORS = ['#F1F3F6', '#FEF3C7', '#FDE68A', '#FBBF24', '#F97316'];

export function ActivityHeatmap({
  matrix,
  rowLabels,
  colLabels,
  total,
}: {
  matrix: number[][];
  rowLabels: string[];
  colLabels: string[];
  total: number;
}) {
  const max = Math.max(0, ...matrix.flat());
  const [hovered, setHovered] = useState<{ row: number; col: number; value: number } | null>(null);
  const heatColor = (v: number) => {
    if (v <= 0 || max === 0) return HEAT_COLORS[0];
    const idx = Math.min(HEAT_COLORS.length - 1, Math.max(1, Math.ceil((v / max) * (HEAT_COLORS.length - 1))));
    return HEAT_COLORS[idx];
  };
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[#5E6C84]">
          <strong className="text-base font-bold tabular-nums text-[#172B4D]">{total.toLocaleString('pt-PT')}</strong>{' '}
          interacções no período
        </p>
        <span className="flex items-center gap-1 text-[10px] text-[#8993A4]">
          Menos
          {HEAT_COLORS.map((c) => (
            <span key={c} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} />
          ))}
          Mais
        </span>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[300px]">
          <div className="grid grid-cols-[52px_repeat(7,1fr)] items-center gap-1 pb-1">
            <span />
            {colLabels.map((c) => (
              <span key={c} className="text-center text-[10px] font-semibold text-[#5E6C84]">{c}</span>
            ))}
          </div>
          {matrix.map((row, r) => (
            <div key={rowLabels[r]} className="grid grid-cols-[52px_repeat(7,1fr)] items-center gap-1 py-0.5">
              <span className="text-[10px] font-medium tabular-nums text-[#5E6C84]">{rowLabels[r]}</span>
              {row.map((v, c) => (
                <button
                  key={c}
                  type="button"
                  title={`${colLabels[c]} · ${rowLabels[r]} — ${v} ${v === 1 ? 'interacção' : 'interacções'}`}
                  aria-label={`${colLabels[c]} ${rowLabels[r]}: ${v} interacções`}
                  onMouseEnter={() => setHovered({ row: r, col: c, value: v })}
                  onFocus={() => setHovered({ row: r, col: c, value: v })}
                  className="h-7 rounded-md transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-[#F96326]"
                  style={{ background: heatColor(v) }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-2 h-4 text-[11px] tabular-nums text-[#5E6C84]" aria-live="polite">
        {hovered
          ? `${colLabels[hovered.col]} · ${rowLabels[hovered.row]} — ${hovered.value} ${hovered.value === 1 ? 'interacção' : 'interacções'}`
          : 'Passe o cursor sobre uma célula para ver o detalhe.'}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Leads recentes (Monex Recent Lead)                                  */
/* ------------------------------------------------------------------ */

export type RecentLeadItem = {
  id: string;
  name: string;
  detail: string;
  statusLabel: string;
  badgeClass: string;
  score?: number;
};

const AVATAR_BG = ['bg-[#FFF1E8] text-[#E05218]', 'bg-[#EEF1F5] text-[#172B4D]', 'bg-[#E6F7EE] text-[#0F7A43]', 'bg-[#FEF3C7] text-[#92400E]', 'bg-[#FEE2E2] text-[#B91C1C]'];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
}

export function RecentLeadsList({ items, onSelect }: { items: RecentLeadItem[]; onSelect?: (id: string) => void }) {
  if (items.length === 0) return <EmptyChart message="Sem leads registados no período seleccionado." />;
  return (
    <ul className="divide-y divide-[#F1F3F6]">
      {items.map((item, idx) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => onSelect?.(item.id)}
            className="group flex w-full items-center gap-3 rounded-lg px-1 py-2.5 text-left transition-colors hover:bg-[#F7F8FA]"
          >
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${AVATAR_BG[idx % AVATAR_BG.length]}`}>
              {initials(item.name) || '?'}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-[#172B4D]">{item.name}</span>
              <span className="block truncate text-[11px] text-[#6B778C]">{item.detail}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              {typeof item.score === 'number' && (
                <span className="text-[11px] font-bold tabular-nums text-[#F96326]" title="Pontuação do lead">
                  {item.score}
                </span>
              )}
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.badgeClass}`}>{item.statusLabel}</span>
              <ChevronRight className="h-4 w-4 text-[#C1C7D0] transition-transform group-hover:translate-x-0.5 group-hover:text-[#F96326]" />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Tracker de vendas/pagamentos (LemonLead Deal Payment Tracker)       */
/* ------------------------------------------------------------------ */

export type PaymentRow = {
  id: string;
  number: string;
  client: string;
  owner: string;
  dateLabel: string;
  amountLabel: string;
  paidPercent: number;
  statusLabel: string;
  statusClass: string;
};

export function PaymentTracker({ rows }: { rows: PaymentRow[] }) {
  if (rows.length === 0) return <EmptyChart message="Sem vendas registadas no período seleccionado." />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-[#E8EBEF] text-[11px] uppercase tracking-wide text-[#8993A4]">
            <th scope="col" className="pb-2.5 pr-3 font-semibold">Venda</th>
            <th scope="col" className="pb-2.5 pr-3 font-semibold">Cliente</th>
            <th scope="col" className="pb-2.5 pr-3 font-semibold">Responsável</th>
            <th scope="col" className="pb-2.5 pr-3 font-semibold">Data</th>
            <th scope="col" className="pb-2.5 pr-3 font-semibold">Valor</th>
            <th scope="col" className="w-36 pb-2.5 pr-3 font-semibold">Pago</th>
            <th scope="col" className="pb-2.5 font-semibold">Estado</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F1F3F6]">
          {rows.map((row) => (
            <tr key={row.id} className="transition-colors hover:bg-[#F7F8FA]">
              <td className="py-3 pr-3 font-semibold tabular-nums text-[#172B4D]">{row.number}</td>
              <td className="max-w-[180px] truncate py-3 pr-3 text-[#252A34]">{row.client}</td>
              <td className="py-3 pr-3 text-[#5E6C84]">{row.owner}</td>
              <td className="whitespace-nowrap py-3 pr-3 tabular-nums text-[#5E6C84]">{row.dateLabel}</td>
              <td className="whitespace-nowrap py-3 pr-3 font-semibold tabular-nums text-[#172B4D]">{row.amountLabel}</td>
              <td className="py-3 pr-3">
                <span className="flex items-center gap-2">
                  <span className="h-1.5 w-20 overflow-hidden rounded-full bg-[#EEF1F5]">
                    <span
                      className={`block h-full rounded-full ${row.paidPercent >= 100 ? 'bg-[#0F9D58]' : 'bg-[#F96326]'}`}
                      style={{ width: `${Math.max(0, Math.min(100, row.paidPercent))}%` }}
                    />
                  </span>
                  <span className="text-[11px] tabular-nums text-[#5E6C84]">{row.paidPercent}%</span>
                </span>
              </td>
              <td className="py-3">
                <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${row.statusClass}`}>{row.statusLabel}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
