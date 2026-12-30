import React, { useMemo, useState } from 'react';
import { HandCoins, Link2, Plus, ReceiptText, UserCheck, XCircle } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency, formatDatePT } from '../../lib/formatters';
import { EmptyState, GhostButton, PrimaryButton, SecondaryButton } from '../../components/ui/Primitives';
import { calculatePartnerCommissions, hasCompletedWithdrawalIdentity } from '../partners/rules';
import { PAYOUT_METHOD_LABELS, WITHDRAWAL_STATUS_META } from './salesUtils';
import { WithdrawalRequestModal } from './WithdrawalRequestModal';
import { WithdrawalConfirmModal } from './WithdrawalConfirmModal';
import { WithdrawalKycModal } from './WithdrawalKycModal';
import { WithdrawalKycLinkModal } from './WithdrawalKycLinkModal';
import { WithdrawalReceiptModal } from './WithdrawalReceiptModal';
import { WithdrawalDetailsModal } from './WithdrawalDetailsModal';
import type { CommissionWithdrawal, CommissionWithdrawalStatus } from '../../types/crm';

function maskMiddle(value: string): string {
  const v = String(value || '').trim();
  if (v.length <= 8) return v;
  return `${v.slice(0, 4)}••••${v.slice(-4)}`;
}

export function WithdrawalsPanel() {
  const { dataset, can, cancelCommissionWithdrawal } = useCRM();
  const [requestOpen, setRequestOpen] = useState(false);
  const [confirming, setConfirming] = useState<CommissionWithdrawal | null>(null);
  const [kycFor, setKycFor] = useState<CommissionWithdrawal | null>(null);
  const [kycLinkFor, setKycLinkFor] = useState<CommissionWithdrawal | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<CommissionWithdrawal | null>(null);
  const [statusFilter, setStatusFilter] = useState<'todos' | CommissionWithdrawalStatus>('todos');

  const withdrawals = useMemo(
    () => [...(dataset?.commissionWithdrawals ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [dataset?.commissionWithdrawals]
  );

  const totals = useMemo(() => {
    const sales = dataset?.sales ?? [];
    const accrued = [...calculatePartnerCommissions(sales).values()].reduce((s, v) => s + v, 0);
    const payments = dataset?.commissionPayments ?? [];
    const paidByLedger = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const pending = withdrawals.filter((w) => w.status === 'pendente' || w.status === 'validada').reduce((s, w) => s + w.amount, 0);
    const paidWithdrawals = withdrawals.filter((w) => w.status === 'paga').reduce((s, w) => s + w.amount, 0);
    return {
      available: Math.max(0, accrued - paidByLedger - pending),
      pending,
      pendingCount: withdrawals.filter((w) => w.status === 'pendente' || w.status === 'validada').length,
      paidWithdrawals,
    };
  }, [dataset?.sales, dataset?.commissionPayments, withdrawals]);

  const visible = statusFilter === 'todos' ? withdrawals : withdrawals.filter((w) => w.status === statusFilter);
  const detailsWithdrawal = withdrawals.find((w) => w.id === detailsId) ?? null;

  if (!dataset) return null;
  const currency = dataset.workspace.currency || 'AOA';
  const canManage = can('sales.manage');
  const partnerName = (id: string) => dataset.contacts.find((c) => c.id === id)?.fullName ?? 'Parceiro';
  const memberName = (id?: string | null) => dataset.members.find((m) => m.id === id)?.fullName ?? '—';

  const handleCancel = (w: CommissionWithdrawal) => {
    if (!window.confirm(`Cancelar a requisição de saque de ${formatCurrency(w.amount, currency)} de ${partnerName(w.partnerContactId)}?`)) return;
    void cancelCommissionWithdrawal(w.id);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: 'Disponível para saque', value: formatCurrency(totals.available, currency), sub: 'apurada − paga − aguardando pagamento' },
          { label: 'Aguardando pagamento', value: formatCurrency(totals.pending, currency), sub: `${totals.pendingCount} requisição(ões) pendente(s)` },
          { label: 'Saque já pago', value: formatCurrency(totals.paidWithdrawals, currency), sub: 'confirmado com comprovativo' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-[#E8EBEF] bg-white p-4">
            <p className="text-xs font-semibold text-[#5E6C84]">{kpi.label}</p>
            <p className="mt-2 font-mono-num text-[22px] font-bold leading-tight tabular-nums text-[#172B4D]">{kpi.value}</p>
            <p className="mt-1 text-[11px] text-[#8993A4]">{kpi.sub}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Filtrar por estado"
          className="w-48 rounded-lg border border-[#E8EBEF] bg-white px-3 py-2 text-sm"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'todos' | CommissionWithdrawalStatus)}
        >
          <option value="todos">Todos os estados</option>
          <option value="pendente">Aguarda pagamento</option>
          <option value="validada">Dados completos</option>
          <option value="paga">Pagas</option>
          <option value="cancelada">Canceladas</option>
        </select>
        <span className="text-xs text-[#5E6C84]">{visible.length} requisição(ões)</span>
        {canManage && (
          <PrimaryButton className="ml-auto" onClick={() => setRequestOpen(true)}>
            <span className="inline-flex items-center gap-1.5"><Plus className="h-4 w-4" /> Nova requisição de saque</span>
          </PrimaryButton>
        )}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="Sem requisições de saque"
          description="Quando um parceiro pedir um levantamento, registe aqui a requisição (dados básicos). Antes do primeiro pagamento, o sistema exige os dados de identificação e de recebimento."
          actionLabel={canManage ? 'Nova requisição de saque' : undefined}
          onAction={canManage ? () => setRequestOpen(true) : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E8EBEF] bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#F1F3F6] bg-[#F9FAFB] text-left text-[11px] font-bold uppercase tracking-wide text-[#6B778C]">
                <th className="px-4 py-3">Pedido</th>
                <th className="px-4 py-3">Parceiro</th>
                <th className="px-4 py-3 text-right">Valor</th>
                <th className="px-4 py-3">Recebimento</th>
                <th className="px-4 py-3">Registado por</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F3F6]">
              {visible.map((w) => {
                const meta = WITHDRAWAL_STATUS_META[w.status] ?? WITHDRAWAL_STATUS_META.pendente;
                const requestTime = w.createdAt ? new Date(w.createdAt).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : '';
                const destination =
                  w.payoutMethod === 'multicaixa_express'
                    ? maskMiddle(w.multicaixaPhone)
                    : maskMiddle(w.iban || w.accountNumber);
                return (
                  <tr
                    key={w.id}
                    className="cursor-pointer hover:bg-[#FAFBFC]"
                    title="Clique para ver detalhes"
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest('button, a, input, select')) return;
                      setDetailsId(w.id);
                    }}
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#172B4D]">{formatDatePT(w.requestDate)}</p>
                      <p className="text-[11px] text-[#8993A4]">{requestTime}{w.isFirstWithdrawal ? ' · 1.º saque' : ''}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#172B4D]">{partnerName(w.partnerContactId)}</td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold tabular-nums text-[#172B4D]">
                      {formatCurrency(w.amount, currency)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5E6C84]">
                      {PAYOUT_METHOD_LABELS[w.payoutMethod] ?? w.payoutMethod}
                      {destination && <span className="block font-mono-num">{destination}</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5E6C84]">{memberName(w.requestedByMemberId)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${meta.pillClass}`}>{meta.label}</span>
                      {w.status === 'paga' && w.paymentReference && (
                        <span className="mt-1 block font-mono-num text-[11px] text-[#8993A4]">{w.paymentReference}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {canManage && (w.status === 'pendente' || w.status === 'validada') && (
                          <>
                            <PrimaryButton className="px-2.5 py-1 text-[11px]" onClick={() => setConfirming(w)}>
                              <span className="inline-flex items-center gap-1"><HandCoins className="h-3.5 w-3.5" /> Registar pagamento</span>
                            </PrimaryButton>
                            {w.status === 'pendente' && !hasCompletedWithdrawalIdentity(withdrawals, w.partnerContactId) && (
                              <>
                                <GhostButton className="px-2 py-1 text-[11px]" onClick={() => setKycFor(w)}>
                                  <span className="inline-flex items-center gap-1"><UserCheck className="h-3.5 w-3.5" /> Dados 1.º saque</span>
                                </GhostButton>
                                <GhostButton className="px-2 py-1 text-[11px]" onClick={() => setKycLinkFor(w)}>
                                  <span className="inline-flex items-center gap-1"><Link2 className="h-3.5 w-3.5" /> Link ao parceiro</span>
                                </GhostButton>
                              </>
                            )}
                            <GhostButton className="px-2 py-1 text-[11px]" onClick={() => handleCancel(w)}>
                              <XCircle className="h-3.5 w-3.5" /> Cancelar
                            </GhostButton>
                          </>
                        )}
                        {w.status === 'paga' && (
                          <SecondaryButton className="px-2.5 py-1 text-[11px]" onClick={() => setReceipt(w)}>
                            <span className="inline-flex items-center gap-1"><ReceiptText className="h-3.5 w-3.5" /> Comprovativo</span>
                          </SecondaryButton>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <WithdrawalRequestModal open={requestOpen} onClose={() => setRequestOpen(false)} />
      <WithdrawalKycModal withdrawal={kycFor} onClose={() => setKycFor(null)} onSaved={() => setKycFor(null)} />
      <WithdrawalKycLinkModal withdrawal={kycLinkFor} onClose={() => setKycLinkFor(null)} />
      <WithdrawalDetailsModal
        withdrawal={detailsWithdrawal}
        canManage={canManage}
        onClose={() => setDetailsId(null)}
        onCompleteKyc={(w) => { setDetailsId(null); setKycFor(w); }}
        onRegisterPayment={(w) => { setDetailsId(null); setConfirming(w); }}
        onShowReceipt={(w) => { setDetailsId(null); setReceipt(w); }}
        onCancel={(w) => { setDetailsId(null); handleCancel(w); }}
      />
      <WithdrawalConfirmModal
        withdrawal={confirming}
        onClose={() => setConfirming(null)}
        onConfirmed={(confirmed) => {
          // Em modo servidor o reloadData já correu; em demo o dataset persiste logo.
          setReceipt(confirmed);
        }}
      />
      <WithdrawalReceiptModal withdrawal={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
