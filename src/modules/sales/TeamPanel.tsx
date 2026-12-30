import React, { useMemo } from 'react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency, todayISO } from '../../lib/formatters';
import { EmptyState } from '../../components/ui/Primitives';
import { inDateRange, salesPeriodRange } from './salesUtils';
import type { Goal, WorkspaceMember } from '../../types/crm';

function currentGoalForMember(goals: Goal[], memberId: string, today: string): Goal | null {
  const candidates = goals.filter(
    (g) =>
      g.metricKey === 'volume_vendas' &&
      g.scope === 'individual' &&
      g.ownerMemberId === memberId &&
      g.status === 'activa' &&
      g.periodStart <= today &&
      g.periodEnd >= today
  );
  if (candidates.length === 0) return null;
  return candidates.sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))[0];
}

export function TeamPanel() {
  const { dataset } = useCRM();

  const sales = dataset?.sales ?? [];
  const payments = dataset?.payments ?? [];
  const members = (dataset?.members ?? []).filter((m) => m.status === 'ativo');
  const goals = dataset?.goals ?? [];
  const currency = dataset?.workspace.currency || 'AOA';
  const today = todayISO();

  // Período: mês atual por defeito
  const range = useMemo(() => salesPeriodRange('mes', today, '', ''), [today]);

  const rows = useMemo(() => {
    return members.map((member: WorkspaceMember) => {
      const memberSales = sales.filter(
        (s) => s.ownerMemberId === member.id && s.status !== 'cancelada' && inDateRange(s.saleDate, range)
      );
      const billed = memberSales.reduce((sum, s) => sum + s.finalAmount, 0);
      const collected = memberSales.reduce((sum, s) => sum + s.paidAmount, 0);
      const pending = Math.max(0, billed - collected);
      const paidSales = memberSales.filter((s) => s.status === 'pago').length;
      const partnerSales = memberSales.filter((s) => Boolean(s.referredByContactId)).length;
      const goal = currentGoalForMember(goals, member.id, today);
      const goalPct = goal && goal.targetValue > 0 ? Math.min(100, Math.round((billed / goal.targetValue) * 100)) : null;
      // Recebimentos do mês por vendedor (via vendas do vendedor)
      const saleIds = new Set(memberSales.map((s) => s.id));
      const receivedInPeriod = payments
        .filter((p) => saleIds.has(p.saleId) && inDateRange(p.paymentDate, range))
        .reduce((sum, p) => sum + p.amount, 0);
      return {
        member,
        billed,
        collected,
        receivedInPeriod,
        pending,
        count: memberSales.length,
        paidSales,
        partnerSales,
        goal,
        goalPct,
      };
    }).sort((a, b) => b.billed - a.billed);
  }, [members, sales, payments, goals, range, today]);

  if (!dataset) return null;
  if (members.length === 0) {
    return <EmptyState title="Sem membros activos" description="A equipa de vendas aparecerá aqui." />;
  }

  const totals = rows.reduce(
    (acc, r) => ({
      billed: acc.billed + r.billed,
      collected: acc.collected + r.collected,
      receivedInPeriod: acc.receivedInPeriod + r.receivedInPeriod,
      pending: acc.pending + r.pending,
      count: acc.count + r.count,
    }),
    { billed: 0, collected: 0, receivedInPeriod: 0, pending: 0, count: 0 }
  );

  return (
    <div className="space-y-4">
      {/* Totais do mês */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Faturado pela equipa', value: formatCurrency(totals.billed, currency) },
          { label: 'Recebido no mês', value: formatCurrency(totals.receivedInPeriod, currency) },
          { label: 'Em dívida', value: formatCurrency(totals.pending, currency) },
          { label: 'Vendas concretizadas', value: String(totals.count) },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-[#E8EBEF] bg-white p-4">
            <p className="text-xs font-semibold text-[#5E6C84]">{kpi.label}</p>
            <p className="mt-2 font-mono-num text-xl font-bold leading-tight tabular-nums text-[#172B4D]">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E8EBEF] bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#F1F3F6] bg-[#F9FAFB] text-left text-[11px] font-bold uppercase tracking-wide text-[#6B778C]">
              <th className="px-4 py-3">Vendedor</th>
              <th className="px-4 py-3 text-right">Vendas</th>
              <th className="px-4 py-3 text-right">Faturado</th>
              <th className="px-4 py-3 text-right">Recebido</th>
              <th className="px-4 py-3 text-right">Em dívida</th>
              <th className="px-4 py-3 text-right">Via parceiros</th>
              <th className="px-4 py-3">Meta do mês</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F3F6]">
            {rows.map((row) => (
              <tr key={row.member.id} className="hover:bg-[#FAFBFC]">
                <td className="px-4 py-3">
                  <p className="font-semibold text-[#172B4D]">{row.member.fullName}</p>
                  <p className="text-[11px] text-[#8993A4]">{row.member.position || row.member.teamName || row.member.role}</p>
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-[#5E6C84]">
                  {row.count}
                  <span className="block text-[10px] text-[#0F9D58]">{row.paidSales} pagas</span>
                </td>
                <td className="px-4 py-3 text-right font-mono-num font-bold tabular-nums text-[#172B4D]">
                  {formatCurrency(row.billed, currency)}
                </td>
                <td className="px-4 py-3 text-right font-mono-num tabular-nums text-[#0F9D58]">
                  {formatCurrency(row.receivedInPeriod, currency)}
                </td>
                <td className={`px-4 py-3 text-right font-mono-num tabular-nums ${row.pending > 0 ? 'font-bold text-[#F96326]' : 'text-[#9CA3AF]'}`}>
                  {formatCurrency(row.pending, currency)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-[#5E6C84]">{row.partnerSales}</td>
                <td className="px-4 py-3">
                  {row.goal ? (
                    <div className="min-w-[140px]">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#5E6C84]">{row.goalPct}%</span>
                        <span className="tabular-nums text-[#8993A4]">
                          {formatCurrency(row.billed, currency)} / {formatCurrency(row.goal.targetValue, currency)}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#EEF1F5]">
                        <div
                          className={`h-full rounded-full ${row.goalPct !== null && row.goalPct >= 100 ? 'bg-[#0F9D58]' : 'bg-[#F96326]'}`}
                          style={{ width: `${row.goalPct ?? 0}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <span className="text-[11px] text-[#C4CAD4]">Sem meta activa</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-[#8993A4]">
        Valores do mês corrente ({range.from.split('-').reverse().join('/')} – {range.to.split('-').reverse().join('/')}). Metas: objectivos de volume de vendas activos no período.
      </p>
    </div>
  );
}
