import React, { useId, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Helpers visuais e de formatação compacta                            */
/* ------------------------------------------------------------------ */

export type TrendDirection = 'up' | 'down' | 'flat';

export interface DeltaBadgeData {
  label: string;
  direction: TrendDirection;
  pct: number | null;
}

export function computeDelta(current: number, previous: number, suffix = '%'): DeltaBadgeData {
  if (previous <= 0) {
    if (current <= 0) return { label: `0${suffix}`, direction: 'flat', pct: 0 };
    return { label: 'Novo', direction: 'up', pct: null };
  }
  const raw = ((current - previous) / previous) * 100;
  const rounded = Math.abs(raw) >= 10 ? Math.round(raw) : Math.round(raw * 10) / 10;
  if (rounded === 0) return { label: `0${suffix}`, direction: 'flat', pct: 0 };
  return {
    label: `${Math.abs(rounded).toString().replace('.', ',')}${suffix}`,
    direction: rounded > 0 ? 'up' : 'down',
    pct: rounded,
  };
}

export function computePointDelta(currentPct: number, previousPct: number): DeltaBadgeData {
  const diff = Math.round(currentPct - previousPct);
  if (diff === 0) return { label: '0 pts', direction: 'flat', pct: 0 };
  return {
    label: `${Math.abs(diff)} pts`,
    direction: diff > 0 ? 'up' : 'down',
    pct: diff,
  };
}

export function formatShortNumber(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1).replace('.', ',')}M`;
  if (abs >= 1_000) {
    const k = abs / 1_000;
    return `${sign}${k >= 10 ? Math.round(k) : k.toFixed(1).replace('.', ',')}k`;
  }
  return `${sign}${Math.round(abs)}`;
}

export function DeltaBadge({
  delta,
  tone = 'neutral',
}: {
  delta: DeltaBadgeData;
  tone?: 'neutral' | 'orange';
}) {
  const Icon =
    delta.direction === 'up'
      ? ArrowUpRight
      : delta.direction === 'down'
        ? ArrowDownRight
        : Minus;

  const className =
    tone === 'orange'
      ? delta.direction === 'down'
        ? 'bg-[#FEF2F2] text-[#DC2626]'
        : delta.direction === 'flat'
          ? 'bg-[#F3F4F6] text-[#6B7280]'
          : 'bg-[#FFF1EB] text-[#EA580C]'
      : delta.direction === 'down'
        ? 'bg-[#F3F4F6] text-[#374151]'
        : 'bg-[#F3F4F6] text-[#111827]';

  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums whitespace-nowrap ${className}`}
    >
      <Icon className="h-3 w-3 shrink-0" strokeWidth={2.2} />
      {delta.label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Card KPI compacto com Sparkline monocromática                       */
/* ------------------------------------------------------------------ */

export function SparklineKpiCard({
  label,
  value,
  unit,
  delta,
  series,
  footerHint,
}: {
  label: string;
  value: string;
  unit?: string;
  delta: DeltaBadgeData;
  series: number[];
  footerHint?: string;
}) {
  const gradId = useId().replace(/[:]/g, '');
  const { line, area } = useMemo(() => {
    const clean = series.length >= 2 ? series : [0, ...series, 0];
    const w = 136;
    const h = 42;
    const padX = 2;
    const padTop = 6;
    const padBottom = 3;
    const min = Math.min(...clean);
    const max = Math.max(...clean);
    const range = max - min;
    const pts = clean.map((v, i) => {
      const x = padX + (i / Math.max(1, clean.length - 1)) * (w - padX * 2);
      const y =
        range === 0
          ? h - padBottom - 8
          : h - padBottom - ((v - min) / range) * (h - padTop - padBottom);
      return [x, y] as const;
    });
    const lineStr = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const areaStr = `${pts[0][0].toFixed(1)},${h} ${lineStr} ${pts[pts.length - 1][0].toFixed(1)},${h}`;
    return { line: lineStr, area: areaStr };
  }, [series]);

  return (
    <div className="group flex flex-col justify-between rounded-2xl border border-[#ECEEF2] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-colors hover:border-[#DDE1E8]">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[13px] font-medium text-[#6B7280]">{label}</p>
        <DeltaBadge delta={delta} />
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1">
            <span className="text-[28px] font-bold leading-none tracking-tight text-[#111827] tabular-nums">
              {value}
            </span>
            {unit && (
              <span className="text-xs font-medium text-[#9CA3AF] whitespace-nowrap">{unit}</span>
            )}
          </div>
          {footerHint && (
            <p className="mt-1.5 truncate text-[11px] text-[#9CA3AF]">{footerHint}</p>
          )}
        </div>
        <svg
          viewBox="0 0 136 42"
          className="h-10 w-28 shrink-0 sm:w-32"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9CA3AF" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#9CA3AF" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <polygon points={area} fill={`url(#${gradId})`} />
          <polyline
            points={line}
            fill="none"
            stroke="#6B7280"
            strokeWidth={1.6}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Gráfico de Receita (curva laranja + linha tracejada anterior)       */
/* ------------------------------------------------------------------ */

export interface RevenuePoint {
  label: string;
  subLabel: string;
  current: number;
  previous: number;
}

function RevenueTooltip({
  active,
  payload,
  formatValue,
}: {
  active?: boolean;
  payload?: Array<{ payload: RevenuePoint }>;
  formatValue: (v: number) => string;
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  const delta = computeDelta(point.current, point.previous);
  return (
    <div className="min-w-[190px] rounded-xl border border-[#ECEEF2] bg-white px-3.5 py-3 shadow-[0_12px_32px_rgba(17,24,39,0.10)]">
      <div className="mb-2.5 flex items-baseline gap-2">
        <span className="text-xs font-bold text-[#111827]">{point.label}</span>
        <span className="text-[11px] font-medium text-[#9CA3AF]">{point.subLabel}</span>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="h-6 w-[3px] rounded-full bg-[#F96326]" />
            <div>
              <p className="text-[10px] font-medium leading-tight text-[#9CA3AF]">Período actual</p>
              <p className="text-xs font-bold leading-tight text-[#111827] tabular-nums">
                {formatValue(point.current)}
              </p>
            </div>
          </div>
          {delta.direction !== 'flat' && (
            <span
              className={`text-[11px] font-bold tabular-nums ${
                delta.direction === 'up' ? 'text-[#EA580C]' : 'text-[#DC2626]'
              }`}
            >
              {delta.direction === 'up' ? '+' : '-'}
              {delta.label}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="h-6 w-[3px] rounded-full bg-[#D1D5DB]" />
          <div>
            <p className="text-[10px] font-medium leading-tight text-[#9CA3AF]">Período anterior</p>
            <p className="text-xs font-semibold leading-tight text-[#4B5563] tabular-nums">
              {formatValue(point.previous)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function RevenueComparisonChart({
  data,
  formatValue,
}: {
  data: RevenuePoint[];
  formatValue: (v: number) => string;
}) {
  const gradId = useId().replace(/[:]/g, '');
  const hasValues = data.some((d) => d.current > 0 || d.previous > 0);

  return (
    <div className="h-[225px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F96326" stopOpacity={0.18} />
              <stop offset="85%" stopColor="#F96326" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#F1F3F6" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 10.5, fill: '#9CA3AF' }}
            axisLine={false}
            tickLine={false}
            minTickGap={28}
            tickMargin={8}
          />
          <YAxis
            tick={{ fontSize: 10.5, fill: '#9CA3AF' }}
            axisLine={false}
            tickLine={false}
            width={44}
            domain={hasValues ? [0, 'auto'] : [0, 100]}
            tickFormatter={(v: number) => formatShortNumber(Number(v))}
          />
          <Tooltip
            content={<RevenueTooltip formatValue={formatValue} />}
            cursor={{ stroke: '#D1D5DB', strokeWidth: 1, strokeDasharray: '4 4' }}
          />
          <Area
            type="monotone"
            dataKey="previous"
            stroke="#CBD5E1"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            fill="transparent"
            dot={false}
            activeDot={{ r: 4, fill: '#FFFFFF', stroke: '#9CA3AF', strokeWidth: 2 }}
          />
          <Area
            type="monotone"
            dataKey="current"
            stroke="#EA580C"
            strokeWidth={2.2}
            fill={`url(#${gradId})`}
            dot={false}
            activeDot={{ r: 5, fill: '#EA580C', stroke: '#FFFFFF', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Fluxo de Facturação — Ribbon SVG estilo Sankey/Funil                */
/* ------------------------------------------------------------------ */

export interface BillingStage {
  label: string;
  value: number;
  displayValue: string;
}

function buildFunnelRibbonPath(
  segments: Array<{ x: number; half: number }>,
  centerY: number
): string {
  if (segments.length === 0) return '';
  let d = `M ${segments[0].x.toFixed(1)} ${(centerY - segments[0].half).toFixed(1)}`;
  for (let i = 0; i < segments.length - 1; i += 1) {
    const p0 = segments[i];
    const p1 = segments[i + 1];
    const mx = (p0.x + p1.x) / 2;
    d += ` C ${mx.toFixed(1)} ${(centerY - p0.half).toFixed(1)}, ${mx.toFixed(1)} ${(centerY - p1.half).toFixed(1)}, ${p1.x.toFixed(1)} ${(centerY - p1.half).toFixed(1)}`;
  }

  const last = segments[segments.length - 1];
  d += ` L ${last.x.toFixed(1)} ${(centerY + last.half).toFixed(1)}`;

  for (let i = segments.length - 1; i > 0; i -= 1) {
    const p0 = segments[i];
    const p1 = segments[i - 1];
    const mx = (p0.x + p1.x) / 2;
    d += ` C ${mx.toFixed(1)} ${(centerY + p0.half).toFixed(1)}, ${mx.toFixed(1)} ${(centerY + p1.half).toFixed(1)}, ${p1.x.toFixed(1)} ${(centerY + p1.half).toFixed(1)}`;
  }

  d += ' Z';
  return d;
}

export function BillingFlowChart({
  stages,
  emptyMessage = 'Sem vendas no período para calcular o fluxo.',
}: {
  stages: BillingStage[];
  emptyMessage?: string;
}) {
  const maxVal = Math.max(0, ...stages.map((s) => s.value));
  const width = 360;
  const height = 232;
  const centerY = 114;
  const maxHalf = 80;
  const padX = 18;
  const usableW = width - padX * 2;
  const shelfHalf = 14;

  const stageCenters = useMemo(
    () => stages.map((_, i) => padX + (i + 0.5) * (usableW / Math.max(1, stages.length))),
    [stages, usableW]
  );

  // Escala linear real para preservar o efeito afunilado proporcional aos valores
  const stageHalfs = useMemo(() => {
    if (maxVal <= 0) return stages.map(() => 18);
    return stages.map((s) => {
      if (s.value <= 0) return 6;
      const ratio = s.value / maxVal;
      return Math.max(16, ratio * maxHalf);
    });
  }, [maxVal, stages]);

  // Constrói patamares planos em cada etapa com pescoço curvo (S-curve) entre etapas
  const makeSegments = (scale: number, minHalf: number, tailFactor: number) => {
    const segs: Array<{ x: number; half: number }> = [];
    if (stageCenters.length === 0) return segs;

    const firstHalf = Math.max(minHalf, stageHalfs[0] * scale);
    segs.push({ x: 0, half: Math.min(maxHalf, firstHalf * 1.08) });

    stageCenters.forEach((cx, i) => {
      const h = Math.max(minHalf, stageHalfs[i] * scale);
      segs.push({ x: Math.max(2, cx - shelfHalf), half: h });
      segs.push({ x: Math.min(width - 2, cx + shelfHalf), half: h });
    });

    const lastHalf = Math.max(minHalf * 0.85, stageHalfs[stageHalfs.length - 1] * scale * tailFactor);
    segs.push({ x: width, half: lastHalf });
    return segs;
  };

  const outerPath = useMemo(() => buildFunnelRibbonPath(makeSegments(1.0, 16, 0.92), centerY), [stageCenters, stageHalfs]);
  const midPath = useMemo(() => buildFunnelRibbonPath(makeSegments(0.68, 12, 0.92), centerY), [stageCenters, stageHalfs]);
  const corePath = useMemo(() => buildFunnelRibbonPath(makeSegments(0.38, 8, 0.94), centerY), [stageCenters, stageHalfs]);

  if (maxVal <= 0) {
    return (
      <div className="flex h-[232px] flex-col items-center justify-center rounded-xl bg-[#F8F9FB] px-4 text-center">
        <div className="mb-3 h-2 w-32 rounded-full bg-[#ECEEF2]" />
        <p className="text-xs font-medium text-[#6B7280]">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[232px] w-full"
        role="img"
        aria-label={`Fluxo de facturação: ${stages.map((s) => `${s.label} ${s.displayValue}`).join(', ')}`}
      >
        {/* Guias verticais subtis por etapa */}
        {stageCenters.map((cx, i) => (
          <line
            key={`guide-${stages[i].label}`}
            x1={cx}
            y1={24}
            x2={cx}
            y2={198}
            stroke="#ECEEF2"
            strokeWidth={1}
          />
        ))}

        {/* Percentagens de retenção entre etapas */}
        {stages.slice(1).map((stage, i) => {
          const prev = stages[i];
          const pct = prev.value > 0 ? Math.min(100, Math.round((stage.value / prev.value) * 100)) : 0;
          const midX = (stageCenters[i] + stageCenters[i + 1]) / 2;
          return (
            <text
              key={`pct-${stage.label}`}
              x={midX}
              y={15}
              textAnchor="middle"
              fill="#6B7280"
              fontSize={10.5}
              fontWeight={600}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {pct}%
            </text>
          );
        })}

        {/* Camadas afuniladas em tons quentes de laranja */}
        <path d={outerPath} fill="#FEE4D6" />
        <path d={midPath} fill="#FAA47A" />
        <path d={corePath} fill="#F96326" />

        {/* Etiquetas brancas com valores no centro de cada etapa */}
        {stages.map((stage, i) => {
          const cx = stageCenters[i];
          const pillW = Math.max(54, Math.min(78, stage.displayValue.length * 7.2 + 16));
          return (
            <g key={`pill-${stage.label}`}>
              <rect
                x={cx - pillW / 2}
                y={centerY - 12}
                width={pillW}
                height={24}
                rx={12}
                fill="#FFFFFF"
                style={{ filter: 'drop-shadow(0 2px 6px rgba(17, 24, 39, 0.12))' }}
              />
              <text
                x={cx}
                y={centerY + 4}
                textAnchor="middle"
                fill="#111827"
                fontSize={11}
                fontWeight={700}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {stage.displayValue}
              </text>
              <text
                x={cx}
                y={218}
                textAnchor="middle"
                fill="#6B7280"
                fontSize={11}
                fontWeight={500}
              >
                {stage.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Gráfico de barras diárias/semanais com linha de meta tracejada      */
/* ------------------------------------------------------------------ */

export interface ActivityBarPoint {
  label: string;
  count: number;
  isHighlight?: boolean;
}

function ActivityBarTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ActivityBarPoint }>;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#ECEEF2] bg-white px-2.5 py-1.5 text-xs shadow-md">
      <span className="font-semibold text-[#111827]">{item.label}</span>
      <span className="ml-2 font-bold text-[#EA580C] tabular-nums">
        {item.count} {item.count === 1 ? 'registo' : 'registos'}
      </span>
    </div>
  );
}

export function ActivityTargetBarChart({
  data,
  target,
}: {
  data: ActivityBarPoint[];
  target: number;
}) {
  const maxValue = Math.max(target, ...data.map((d) => d.count), 1);

  return (
    <div className="relative h-[168px] w-full pt-1">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 18, right: 4, left: 4, bottom: 0 }} barCategoryGap="18%">
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            interval={data.length > 10 ? Math.floor(data.length / 7) : 0}
            tick={({ x, y, payload }: any) => {
              const point = data.find((d) => d.label === payload.value);
              const highlight = Boolean(point?.isHighlight);
              return (
                <text
                  x={x}
                  y={Number(y) + 12}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={highlight ? 700 : 500}
                  fill={highlight ? '#EA580C' : '#9CA3AF'}
                >
                  {payload.value}
                </text>
              );
            }}
          />
          <YAxis hide domain={[0, Math.ceil(maxValue * 1.18)]} />
          <Tooltip content={<ActivityBarTooltip />} cursor={{ fill: 'rgba(243, 244, 246, 0.55)', radius: 8 }} />
          <ReferenceLine
            y={target}
            stroke="#111827"
            strokeDasharray="3 3"
            strokeWidth={1.3}
            label={({ viewBox }: any) => {
              const bx = (viewBox?.x ?? 0) + 2;
              const by = (viewBox?.y ?? 0) - 18;
              const text = `Meta: ${target}`;
              const w = Math.max(54, text.length * 6.2 + 12);
              return (
                <g>
                  <rect x={bx} y={by} width={w} height={18} rx={6} fill="#111827" />
                  <text
                    x={bx + w / 2}
                    y={by + 12}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize={9.5}
                    fontWeight={600}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {text}
                  </text>
                </g>
              );
            }}
          />
          <Bar dataKey="count" radius={[7, 7, 4, 4]} maxBarSize={36}>
            {data.map((entry, idx) => (
              <Cell
                key={`bar-${entry.label}-${idx}`}
                fill={entry.isHighlight ? '#F96326' : '#E5E7EB'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Heatmap Dot-Matrix (círculos) — estilo "Tasks shipped"              */
/* ------------------------------------------------------------------ */

const DOT_RAMP = ['#F1F2F4', '#FDD8C5', '#FBA67D', '#F96326', '#C2410C'];

export interface DotHeatmapDay {
  dateKey: string;
  label: string;
  count: number;
  monthLabel?: string;
}

export function DotMatrixHeatmap({
  columns,
  monthMarkers,
}: {
  columns: DotHeatmapDay[][];
  monthMarkers: Array<{ colIndex: number; label: string }>;
}) {
  const [hovered, setHovered] = useState<DotHeatmapDay | null>(null);
  const max = useMemo(
    () => Math.max(0, ...columns.flat().map((d) => d.count)),
    [columns]
  );

  const colorFor = (count: number) => {
    if (count <= 0 || max === 0) return DOT_RAMP[0];
    const ratio = count / max;
    if (ratio <= 0.25) return DOT_RAMP[1];
    if (ratio <= 0.5) return DOT_RAMP[2];
    if (ratio <= 0.75) return DOT_RAMP[3];
    return DOT_RAMP[4];
  };

  return (
    <div className="space-y-2.5">
      <div className="overflow-x-auto pb-1">
        <div className="inline-block min-w-full">
          {/* Rótulos dos meses */}
          <div
            className="mb-1.5 grid gap-[5px]"
            style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(10px, 1fr))` }}
          >
            {columns.map((_, colIdx) => {
              const marker = monthMarkers.find((m) => m.colIndex === colIdx);
              return (
                <span
                  key={`m-${colIdx}`}
                  className="text-[10px] font-medium leading-none text-[#9CA3AF] whitespace-nowrap"
                >
                  {marker?.label ?? ''}
                </span>
              );
            })}
          </div>

          {/* Grelha 7 linhas (Seg -> Dom) x N semanas */}
          <div
            className="grid gap-[5px]"
            style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(10px, 1fr))` }}
            role="grid"
            aria-label="Mapa de ritmo de tarefas concluídas"
          >
            {columns.map((week, colIdx) => (
              <div key={`col-${colIdx}`} className="flex flex-col gap-[5px]">
                {week.map((day) => (
                  <button
                    key={day.dateKey}
                    type="button"
                    aria-label={`${day.label}: ${day.count} ${day.count === 1 ? 'tarefa concluída' : 'tarefas concluídas'}`}
                    title={`${day.label} · ${day.count} ${day.count === 1 ? 'concluída' : 'concluídas'}`}
                    onMouseEnter={() => setHovered(day)}
                    onFocus={() => setHovered(day)}
                    onMouseLeave={() => setHovered(null)}
                    className="mx-auto h-2.5 w-2.5 rounded-full transition-transform hover:scale-125 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F96326] sm:h-[11px] sm:w-[11px]"
                    style={{ backgroundColor: colorFor(day.count) }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Rodapé com legenda e leitura do ponto activo */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#9CA3AF]">
        <span className="truncate tabular-nums" aria-live="polite">
          {hovered
            ? `${hovered.label}: ${hovered.count} ${hovered.count === 1 ? 'tarefa' : 'tarefas'}`
            : 'Seg – Dom, de cima para baixo'}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          Menos
          {DOT_RAMP.map((c) => (
            <span
              key={c}
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: c }}
            />
          ))}
          Mais
        </span>
      </div>
    </div>
  );
}
