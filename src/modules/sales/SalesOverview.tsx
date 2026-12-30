import React, { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency } from '../../lib/formatters';
import {
  ChartCard,
  DeltaPill,
  EmptyChart,
  FunnelBars,
  MiniRing,
  percentDelta,
  StackedBreakdown,
} from '../dashboard/DashboardCharts';
import {
  inDateRange,
  previousPeriodRange,
  salesPeriodRange,
  type SalesPeriod,
} from './salesUtils';

function todayLocal(): string {
  return new Date().toISOString().slice(0, 10);
}

export function SalesOverview({
  period,
  customFrom,
  customTo,
}: {
  period: SalesPeriod;
  customFrom: string;
  customTo: string;
}) {
  const { dataset } = useCRM();

  const today = todayLocal();
  const range = salesPeriodRange(period, today, customFrom || today, customTo || customFrom || today);
  const prevRange = previousPeriodRange(range);

  const currency = dataset?.workspace.currency || 'AOA';
  const sales = dataset?.sales ?? [];
  const payments = dataset?.payments ?? [];
  const referrals = dataset?.referrals ?? [];

  const activeSales = useMemo(() => sales.filter((s) => s.status !== 'cancelada'), [sales]);

  const kpis = useMemo(() => {
    const inRange = activeSales.filter((s) => inDateRange(s.saleDate, range));
    const inPrev = activeSales.filter((s) => inDateRange(s.saleDate, prevRange));
    const billed = inRange.reduce((sum, s) => sum + s.finalAmount, 0);
    const billedPrev = inPrev.reduce((sum, s) => sum + s.finalAmount, 0);
    const received = payments
      .filter((p) => inDateRange(p.paymentDate, range))
      .reduce((sum, p) => sum + p.amount, 0);
    const receivedPrev = payments
      .filter((p) => inDateRange(p.paymentDate, prevRange))
      .reduce((sum, p) => sum + p.amount, 0);
    const pending = activeSales
      .filter((s) => s.status !== 'pago')
      .reduce((sum, s) => sum + Math.max(0, s.finalAmount - s.paidAmount), 0);
    const paidCount = inRange.filter((s) => s.status === 'pago').length;
    const collectionRate = inRange.length ? Math.round((paidCount / inRange.length) * 100) : 0;
    return {
      billed,
      billedPrev,
      billedDelta: percentDelta(billed, billedPrev),
      received,
      receivedDelta: percentDelta(received, receivedPrev),
      pending,
      count: inRange.length,
      avgTicket: inRange.length ? billed / inRange.length : 0,
      collectionRate,
    };
  }, [activeSales, payments, range, prevRange]);

  const monthlyChart = useMemo(() => {
    const buckets = new Map<string, { label: string; billed: number; received: number }>();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(`${today}T12:00:00`);
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      buckets.set(key, {
        label: d.toLocaleDateString('pt-PT', { month: 'short' }).replace('.', ''),
        billed: 0,
        received: 0,
      });
    }
    for (const s of activeSales) {
      const key = (s.saleDate || '').slice(0, 7);
      const bucket = buckets.get(key);
      if (bucket) bucket.billed += s.finalAmount;
    }
    for (const p of payments) {
      const key = (p.paymentDate || '').slice(0, 7);
      const bucket = buckets.get(key);
      if (bucket) bucket.received += p.amount;
    }
    return [...buckets.values()];
  }, [activeSales, payments, today]);

  const funnel = useMemo(() => {
    const refs = referrals.filter((r) => inDateRange(r.referralDate || r.createdAt, range));
    const negotiating = refs.filter((r) => r.stageStatus === 'oportunidade' || r.stageStatus === 'em_negociacao').length;
    const won = refs.filter((r) => r.stageStatus === 'concretizada').length;
    const periodSales = activeSales.filter((s) => inDateRange(s.saleDate, range));
    const paidSales = periodSales.filter((s) => s.status === 'pago').length;
    const paidPayments = payments.filter((p) => inDateRange(p.paymentDate, range)).length;
    return [
      { label: 'Indicações recebidas', total: refs.length },
      { label: 'Em negociação', total: negotiating },
      { label: 'Vendas concretizadas', total: Math.max(won, periodSales.length) },
      { label: 'Totalmente pagas', total: paidSales },
      { label: 'Pagamentos recebidos', total: paidPayments },
    ];
  }, [referrals, activeSales, payments, range]);

  const channelMix = useMemo(() => {
    const inRange = activeSales.filter((s) => inDateRange(s.saleDate, range));
    const direct = inRange.filter((s) => !s.referredByContactId);
    const partner = inRange.filter((s) => Boolean(s.referredByContactId));
    return [
      {
        label: 'Venda directa',
        color: '#F96326',
        value: direct.reduce((sum, s) => sum + s.finalAmount, 0),
        count: direct.length,
      },
      {
        label: 'Parceiro indicado',
        color: '#315AA6',
        value: partner.reduce((sum, s) => sum + s.finalAmount, 0),
        count: partner.length,
      },
    ];
  }, [activeSales, range]);

  if (!dataset) return null;

  const fmt = (v: number) => formatCurrency(v, currency);

  return (
    <div className="space-y-4">
      {/* KPIs hero */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Faturado', value: fmt(kpis.billed), delta: kpis.billedDelta, sub: `${kpis.count} vendas no período` },
          { label: 'Recebido', value: fmt(kpis.received), delta: kpis.receivedDelta, sub: 'pagamentos confirmados' },
          { label: 'Em dívida', value: fmt(kpis.pending), delta: null, sub: 'saldo por cobrar (actual)' },
          { label: 'Taxa de cobrança', value: `${kpis.collectionRate}%`, delta: null, sub: `ticket médio ${fmt(kpis.avgTicket)}` },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-[#E8EBEF] bg-white p-4">
            <p className="truncate text-xs font-semibold text-[#5E6C84]">{kpi.label}</p>
            <p className="mt-2 text-[22px] font-bold leading-tight tabular-nums text-[#172B4D]">{kpi.value}</p>
            <p className="mt-1 flex flex-wrap items-center gap-1.5">
              {kpi.delta && <DeltaPill delta={kpi.delta} />}
              <span className="text-[11px] text-[#8993A4]">{kpi.sub}</span>
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard title="Faturação vs Recebimentos" subtitle="Últimos 6 meses" className="xl:col-span-2">
          {monthlyChart.every((m) => m.billed === 0 && m.received === 0) ? (
            <EmptyChart message="Ainda não há movimento para mostrar." />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyChart} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF1F5" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B778C' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#6B778C' }} axisLine={false} tickLine={false} width={70} tickFormatter={(v: number) => formatCurrency(v, currency).replace(/,.*$/, '')} />
                <Tooltip formatter={(value: any, name: any) => [formatCurrency(Number(value), currency), name === 'billed' ? 'Faturado' : 'Recebido']} />
                <Legend formatter={(value: any) => (value === 'billed' ? 'Faturado' : 'Recebido')} iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="billed" fill="#F96326" radius={[4, 4, 0, 0]} maxBarSize={26} />
                <Bar dataKey="received" fill="#0F9D58" radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Taxa de cobrança" subtitle="Vendas 100% pagas no período">
          <div className="flex items-center justify-center py-4">
            <MiniRing percent={kpis.collectionRate} size={120} />
          </div>
          <p className="mt-2 text-center text-xs text-[#5E6C84]">
            {kpis.count > 0 ? `${Math.round((kpis.collectionRate / 100) * kpis.count)} de ${kpis.count} vendas liquidadas` : 'Sem vendas no período'}
          </p>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartCard title="Funil comercial" subtitle="Indicações → negociação → venda → pagamento">
          <FunnelBars items={funnel} />
        </ChartCard>
        <ChartCard title="Origem das vendas" subtitle="Directas vs indicadas por parceiros">
          <StackedBreakdown items={channelMix} formatValue={fmt} />
        </ChartCard>
      </div>
    </div>
  );
}
