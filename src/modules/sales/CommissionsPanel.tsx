import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Trophy } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency, formatDatePT } from '../../lib/formatters';
import { EmptyState } from '../../components/ui/Primitives';
import { calculatePartnerCommissions, PARTNER_COMMISSION_RATE } from '../partners/rules';
import { PAYMENT_METHOD_LABELS } from './salesUtils';
import type { CommissionPayment } from '../../types/crm';

interface PartnerRow {
  contactId: string;
  name: string;
  accrued: number;
  paid: number;
  pending: number;
  reserved: number;
  salesCount: number;
  lastSaleDate: string;
}

/**
 * Consulta de comissões apuradas/pagas por parceiro. O pagamento NÃO se faz
 * aqui: o único caminho é o fluxo de saque (aba "Saques de Comissão"),
 * que ao confirmar gera o pagamento neste livro-caixa.
 */
export function CommissionsPanel() {
  const { dataset, can } = useCRM();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const sales = dataset?.sales ?? [];
  const commissionPayments = dataset?.commissionPayments ?? [];
  const withdrawals = dataset?.commissionWithdrawals ?? [];
  const contacts = dataset?.contacts ?? [];
  const currency = dataset?.workspace.currency || 'AOA';
  const canManage = can('sales.manage');

  const partnerIds = useMemo(() => {
    const paidPartnerIds = new Set(commissionPayments.map((p) => p.partnerContactId));
    const accrued = calculatePartnerCommissions(sales);
    return new Set([...accrued.keys(), ...paidPartnerIds]);
  }, [sales, commissionPayments]);

  const rows = useMemo<PartnerRow[]>(() => {
    const accruedByPartner = calculatePartnerCommissions(sales);
    const paidByPartner = new Map<string, number>();
    for (const p of commissionPayments) {
      paidByPartner.set(p.partnerContactId, (paidByPartner.get(p.partnerContactId) ?? 0) + p.amount);
    }
    const reservedByPartner = new Map<string, number>();
    for (const w of withdrawals) {
      if (w.status === 'pendente' || w.status === 'validada') {
        reservedByPartner.set(w.partnerContactId, (reservedByPartner.get(w.partnerContactId) ?? 0) + w.amount);
      }
    }
    const salesByPartner = new Map<string, { count: number; lastDate: string }>();
    for (const s of sales) {
      if (!s.referredByContactId || s.status !== 'pago') continue;
      const entry = salesByPartner.get(s.referredByContactId) ?? { count: 0, lastDate: '' };
      entry.count += 1;
      if (s.saleDate > entry.lastDate) entry.lastDate = s.saleDate;
      salesByPartner.set(s.referredByContactId, entry);
    }
    return [...partnerIds]
      .map((contactId) => {
        const accrued = accruedByPartner.get(contactId) ?? 0;
        const paid = paidByPartner.get(contactId) ?? 0;
        const meta = salesByPartner.get(contactId) ?? { count: 0, lastDate: '' };
        return {
          contactId,
          name: contacts.find((c) => c.id === contactId)?.fullName ?? 'Parceiro',
          accrued,
          paid,
          pending: Math.max(0, accrued - paid),
          reserved: reservedByPartner.get(contactId) ?? 0,
          salesCount: meta.count,
          lastSaleDate: meta.lastDate,
        };
      })
      .sort((a, b) => b.accrued - a.accrued || b.pending - a.pending);
  }, [partnerIds, sales, commissionPayments, contacts, withdrawals]);

  const totals = useMemo(
    () => ({
      accrued: rows.reduce((s, r) => s + r.accrued, 0),
      paid: rows.reduce((s, r) => s + r.paid, 0),
      pending: rows.reduce((s, r) => s + r.pending, 0),
    }),
    [rows]
  );

  const salesForPartner = (contactId: string) =>
    sales
      .filter((s) => s.referredByContactId === contactId && s.status === 'pago')
      .sort((a, b) => b.saleDate.localeCompare(a.saleDate));

  const paymentsForPartner = (contactId: string) =>
    commissionPayments
      .filter((p: CommissionPayment) => p.partnerContactId === contactId)
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));

  if (!dataset) return null;

  return (
    <div className="space-y-4">
      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: 'Comissão apurada', value: formatCurrency(totals.accrued, currency), sub: `20% sobre vendas pagadas (${PARTNER_COMMISSION_RATE * 100}%)` },
          { label: 'Comissão paga', value: formatCurrency(totals.paid, currency), sub: `${commissionPayments.length} pagamentos` },
          { label: 'Comissão por pagar', value: formatCurrency(totals.pending, currency), sub: 'saldo disponível para liquidação' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-[#E8EBEF] bg-white p-4">
            <p className="text-xs font-semibold text-[#5E6C84]">{kpi.label}</p>
            <p className="mt-2 font-mono-num text-[22px] font-bold leading-tight tabular-nums text-[#172B4D]">{kpi.value}</p>
            <p className="mt-1 text-[11px] text-[#8993A4]">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="Sem comissões de parceiros"
          description="As comissões aparecem quando vendas indicadas por parceiros ficam totalmente pagas."
        />
      ) : (
        <div className="space-y-3">
          {/* Ranking */}
          {rows.slice(0, 3).length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {rows.slice(0, 3).map((row, idx) => (
                <div key={row.contactId} className="flex items-center gap-3 rounded-2xl border border-[#E8EBEF] bg-white p-4">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold ${idx === 0 ? 'bg-[#FFF1E8] text-[#F96326]' : 'bg-[#F3F4F6] text-[#5E6C84]'}`}>
                    {idx === 0 ? <Trophy className="h-4 w-4" /> : idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#172B4D]">{row.name}</p>
                    <p className="text-[11px] text-[#8993A4]">{row.salesCount} vendas pagas</p>
                  </div>
                  <p className="font-mono-num text-sm font-bold tabular-nums text-[#F96326]">
                    {formatCurrency(row.accrued, currency)}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Tabela de parceiros */}
          <div className="overflow-hidden rounded-2xl border border-[#E8EBEF] bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#F1F3F6] bg-[#F9FAFB] text-left text-[11px] font-bold uppercase tracking-wide text-[#6B778C]">
                  <th className="px-4 py-3">Parceiro</th>
                  <th className="px-4 py-3 text-right">Vendas pagas</th>
                  <th className="px-4 py-3 text-right">Apurada</th>
                  <th className="px-4 py-3 text-right">Paga</th>
                  <th className="px-4 py-3 text-right">Por pagar</th>
                  <th className="px-4 py-3 text-right">Última venda</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F6]">
                {rows.map((row) => {
                  const expanded = expandedId === row.contactId;
                  return (
                    <React.Fragment key={row.contactId}>
                      <tr className="hover:bg-[#FAFBFC]">
                        <td className="px-4 py-3 font-semibold text-[#172B4D]">{row.name}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#5E6C84]">{row.salesCount}</td>
                        <td className="px-4 py-3 text-right font-mono-num font-bold tabular-nums text-[#172B4D]">
                          {formatCurrency(row.accrued, currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num tabular-nums text-[#0F9D58]">
                          {formatCurrency(row.paid, currency)}
                        </td>
                        <td className={`px-4 py-3 text-right font-mono-num font-bold tabular-nums ${row.pending > 0 ? 'text-[#F96326]' : 'text-[#9CA3AF]'}`}>
                          {formatCurrency(row.pending, currency)}
                          {row.reserved > 0 && (
                            <span className="block font-sans text-[10px] font-medium text-[#8993A4]">
                              em saques: {formatCurrency(row.reserved, currency)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-[#6B778C]">
                          {row.lastSaleDate ? formatDatePT(row.lastSaleDate) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setExpandedId(expanded ? null : row.contactId)}
                              className="rounded-lg p-1.5 text-[#6B778C] hover:bg-[#F3F4F6] hover:text-[#172B4D]"
                              aria-label={expanded ? 'Ocultar detalhe' : 'Ver detalhe'}
                            >
                              {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                            </button>

                          </div>
                        </td>
                      </tr>
                      {expanded && (
                        <tr>
                          <td colSpan={7} className="bg-[#F9FAFB] px-4 py-3">
                            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                              <div>
                                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[#9CA3AF]">Vendas que geraram comissão</p>
                                <div className="space-y-1">
                                  {salesForPartner(row.contactId).map((s) => {
                                    const saleCommission = s.finalAmount * PARTNER_COMMISSION_RATE;
                                    return (
                                      <div key={s.id} className="flex items-center justify-between rounded-lg border border-[#ECEEF2] bg-white px-3 py-1.5 text-xs">
                                        <span className="font-mono-num font-semibold text-[#172B4D]">{s.saleNumber}</span>
                                        <span className="text-[#6B778C]">{formatDatePT(s.saleDate)}</span>
                                        <span className="font-mono-num font-bold tabular-nums text-[#F96326]">
                                          {formatCurrency(saleCommission, currency)}
                                        </span>
                                      </div>
                                    );
                                  })}
                                  {salesForPartner(row.contactId).length === 0 && (
                                    <p className="text-xs text-[#9CA3AF]">Sem vendas pagas.</p>
                                  )}
                                </div>
                              </div>
                              <div>
                                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[#9CA3AF]">Pagamentos de comissão</p>
                                <div className="space-y-1">
                                  {paymentsForPartner(row.contactId).map((p) => (
                                    <div key={p.id} className="flex items-center justify-between rounded-lg border border-[#ECEEF2] bg-white px-3 py-1.5 text-xs">
                                      <span className="font-semibold text-[#172B4D]">{PAYMENT_METHOD_LABELS[p.method] ?? p.method}</span>
                                      <span className="text-[#6B778C]">{formatDatePT(p.paymentDate)}</span>
                                      <span className="font-mono-num font-bold tabular-nums text-[#0F9D58]">
                                        {formatCurrency(p.amount, currency)}
                                      </span>
                                    </div>
                                  ))}
                                  {paymentsForPartner(row.contactId).length === 0 && (
                                    <p className="text-xs text-[#9CA3AF]">Ainda sem pagamentos.</p>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {canManage && (
            <div className="flex justify-end">
              <p className="text-xs text-[#5E6C84]">Os pagamentos fazem-se pelo fluxo de saque (requisição → dados → pagamento) na aba “Saques de Comissão”.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
