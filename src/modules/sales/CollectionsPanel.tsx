import React, { useMemo, useState } from 'react';
import { CreditCard, TriangleAlert } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency, formatDatePT, todayISO } from '../../lib/formatters';
import { EmptyState, SecondaryButton } from '../../components/ui/Primitives';
import { PaymentModal } from './PaymentModal';
import { PAYMENT_METHOD_LABELS, daysSinceISO, salePendingAmount } from './salesUtils';
import type { Sale } from '../../types/crm';

const METHOD_COLORS: Record<string, string> = {
  transferencia: '#315AA6',
  multicaixa: '#7C3AED',
  dinheiro: '#0F9D58',
  cartao: '#F96326',
  outro: '#6B778C',
};

const AGING_BUCKETS = [
  { key: 'current', label: '0–30 dias', maxDays: 30, color: '#0F9D58' },
  { key: 'd31', label: '31–60 dias', maxDays: 60, color: '#F5A623' },
  { key: 'd61', label: '61–90 dias', maxDays: 90, color: '#F96326' },
  { key: 'd90', label: '90+ dias', maxDays: Infinity, color: '#DC2626' },
] as const;

function bucketIndex(days: number): number {
  if (days <= 30) return 0;
  if (days <= 60) return 1;
  if (days <= 90) return 2;
  return 3;
}

export function CollectionsPanel() {
  const { dataset, can } = useCRM();
  const [paymentSale, setPaymentSale] = useState<Sale | null>(null);

  const sales = dataset?.sales ?? [];
  const payments = dataset?.payments ?? [];
  const contacts = dataset?.contacts ?? [];
  const currency = dataset?.workspace.currency || 'AOA';
  const today = todayISO();
  const canManage = can('sales.manage');

  const openSales = useMemo(
    () => sales.filter((s) => s.status !== 'cancelada' && salePendingAmount(s) > 0.005),
    [sales]
  );

  const aging = useMemo(() => {
    const buckets = AGING_BUCKETS.map((b) => ({ ...b, amount: 0, count: 0 }));
    for (const sale of openSales) {
      const idx = bucketIndex(daysSinceISO(sale.saleDate, today));
      buckets[idx].amount += salePendingAmount(sale);
      buckets[idx].count += 1;
    }
    return buckets;
  }, [openSales, today]);

  const totalPending = openSales.reduce((sum, s) => sum + salePendingAmount(s), 0);

  const methodTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of payments) map.set(p.method, (map.get(p.method) ?? 0) + p.amount);
    return [...map.entries()]
      .map(([method, amount]) => ({ method, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [payments]);

  const totalReceived = methodTotals.reduce((sum, m) => sum + m.amount, 0);

  const sortedOpen = useMemo(
    () =>
      [...openSales].sort((a, b) => {
        const da = daysSinceISO(a.saleDate, today);
        const db = daysSinceISO(b.saleDate, today);
        return db - da;
      }),
    [openSales, today]
  );

  if (!dataset) return null;

  return (
    <div className="space-y-4">
      {/* Resumo + aging */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E8EBEF] bg-white p-5">
          <p className="text-xs font-semibold text-[#5E6C84]">Total em dívida</p>
          <p className="mt-1.5 font-mono-num text-2xl font-bold tabular-nums text-[#F96326]">
            {formatCurrency(totalPending, currency)}
          </p>
          <p className="mt-1 text-xs text-[#8993A4]">{openSales.length} vendas por liquidar</p>
        </div>
        <div className="rounded-2xl border border-[#E8EBEF] bg-white p-5 lg:col-span-2">
          <p className="mb-3 text-xs font-semibold text-[#5E6C84]">Antiguidade do saldo por cobrar</p>
          <div className="flex h-4 overflow-hidden rounded-full bg-[#EEF1F5]">
            {aging.map((b) =>
              totalPending > 0 ? (
                <div
                  key={b.key}
                  title={`${b.label}: ${formatCurrency(b.amount, currency)}`}
                  style={{ width: `${(b.amount / totalPending) * 100}%`, background: b.color }}
                  className="h-full"
                />
              ) : null
            )}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {aging.map((b) => (
              <div key={b.key} className="rounded-xl bg-[#F7F8FA] px-3 py-2">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B778C]">
                  <span className="h-2 w-2 rounded-full" style={{ background: b.color }} />
                  {b.label}
                </p>
                <p className="mt-0.5 font-mono-num text-sm font-bold tabular-nums text-[#172B4D]">
                  {formatCurrency(b.amount, currency)}
                </p>
                <p className="text-[10px] text-[#8993A4]">{b.count} vendas</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        {/* Vendas em aberto */}
        <div className="xl:col-span-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#172B4D]">Vendas por liquidar</h3>
            <span className="text-[11px] text-[#8993A4]">ordenadas por maior atraso</span>
          </div>
          {sortedOpen.length === 0 ? (
            <EmptyState title="Sem cobranças pendentes" description="Todas as vendas estão liquidadas." />
          ) : (
            <div className="space-y-2">
              {sortedOpen.map((sale) => {
                const contact = contacts.find((c) => c.id === sale.contactId);
                const pending = salePendingAmount(sale);
                const days = daysSinceISO(sale.saleDate, today);
                const bucket = bucketIndex(days);
                return (
                  <div key={sale.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E8EBEF] bg-white px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#172B4D]">
                        {contact?.fullName ?? 'Cliente'}
                        <span className="ml-2 font-mono-num text-[11px] font-normal text-[#9CA3AF]">{sale.saleNumber}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#6B778C]">
                        Venda de {formatDatePT(sale.saleDate)} · {days} {days === 1 ? 'dia' : 'dias'} em aberto
                      </p>
                    </div>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{ background: `${AGING_BUCKETS[bucket].color}1A`, color: AGING_BUCKETS[bucket].color }}
                    >
                      {AGING_BUCKETS[bucket].label}
                    </span>
                    <div className="text-right">
                      <p className="font-mono-num text-sm font-bold tabular-nums text-[#F96326]">
                        {formatCurrency(pending, sale.currency)}
                      </p>
                      <p className="text-[10px] text-[#8993A4]">de {formatCurrency(sale.finalAmount, sale.currency)}</p>
                    </div>
                    {canManage && (
                      <SecondaryButton className="px-2.5 py-1 text-[11px]" onClick={() => setPaymentSale(sale)}>
                        <CreditCard className="h-3.5 w-3.5" />
                        Receber
                      </SecondaryButton>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pagamentos por método */}
        <div className="xl:col-span-2">
          <h3 className="mb-2 text-sm font-bold text-[#172B4D]">Recebimentos por método</h3>
          <div className="rounded-2xl border border-[#E8EBEF] bg-white p-4">
            {methodTotals.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#8993A4]">Ainda sem recebimentos.</p>
            ) : (
              <>
                <div className="flex h-3 overflow-hidden rounded-full bg-[#EEF1F5]">
                  {methodTotals.map((m) => (
                    <div
                      key={m.method}
                      title={`${PAYMENT_METHOD_LABELS[m.method] ?? m.method}: ${formatCurrency(m.amount, currency)}`}
                      style={{ width: `${(m.amount / totalReceived) * 100}%`, background: METHOD_COLORS[m.method] ?? '#6B778C' }}
                      className="h-full"
                    />
                  ))}
                </div>
                <ul className="mt-3 divide-y divide-[#F1F3F6]">
                  {methodTotals.map((m) => (
                    <li key={m.method} className="flex items-center justify-between py-2 text-xs">
                      <span className="flex items-center gap-2 font-medium text-[#252A34]">
                        <span className="h-2.5 w-2.5 rounded-[4px]" style={{ background: METHOD_COLORS[m.method] ?? '#6B778C' }} />
                        {PAYMENT_METHOD_LABELS[m.method] ?? m.method}
                      </span>
                      <span className="font-mono-num font-bold tabular-nums text-[#172B4D]">
                        {formatCurrency(m.amount, currency)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 border-t border-[#F1F3F6] pt-2 text-right text-xs font-semibold text-[#5E6C84]">
                  Total recebido: <span className="font-mono-num tabular-nums text-[#0F9D58]">{formatCurrency(totalReceived, currency)}</span>
                </p>
              </>
            )}
            {aging.some((b) => b.key === 'd90' && b.count > 0) && (
              <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-[#FEF2F2] px-3 py-2 text-[11px] text-[#B91C1C]">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Existem vendas com saldo há mais de 90 dias — prioridade de cobrança.
              </p>
            )}
          </div>
        </div>
      </div>

      <PaymentModal sale={paymentSale} open={Boolean(paymentSale)} onClose={() => setPaymentSale(null)} />
    </div>
  );
}
