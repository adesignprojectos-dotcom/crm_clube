import React from 'react';
import { Printer } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency, formatDatePT } from '../../lib/formatters';
import { GhostButton, Modal, PrimaryButton } from '../../components/ui/Primitives';
import { PARTNER_COMMISSION_RATE } from '../partners/rules';
import { PAYMENT_METHOD_LABELS, PAYOUT_METHOD_LABELS } from './salesUtils';
import type { CommissionWithdrawal } from '../../types/crm';

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#F1F3F6] py-1.5 text-xs">
      <span className="font-semibold text-[#6B778C]">{label}</span>
      <span className="text-right font-medium text-[#172B4D]">{value || '—'}</span>
    </div>
  );
}

export function WithdrawalReceiptModal({
  withdrawal,
  onClose,
}: {
  withdrawal: CommissionWithdrawal | null;
  onClose: () => void;
}) {
  const { dataset } = useCRM();
  if (!dataset || !withdrawal) return null;

  const currency = dataset.workspace.currency || 'AOA';
  const partner = dataset.contacts.find((c) => c.id === withdrawal.partnerContactId);
  const partnerName = partner?.fullName ?? 'Parceiro';
  const requestedBy = dataset.members.find((m) => m.id === withdrawal.requestedByMemberId)?.fullName ?? 'Equipa SCI';
  const confirmedBy = dataset.members.find((m) => m.id === withdrawal.confirmedByMemberId)?.fullName ?? 'Equipa SCI';
  const associatedSales = (dataset.sales ?? []).filter((s) => withdrawal.associatedSaleIds.includes(s.id));
  const salesCommission = associatedSales.reduce((sum, s) => sum + s.finalAmount * PARTNER_COMMISSION_RATE, 0);
  const whatsappDigits = String(withdrawal.whatsapp || partner?.whatsapp || partner?.phone || '').replace(/\D/g, '');
  const whatsappNumber = whatsappDigits.length === 9 && whatsappDigits.startsWith('9') ? `244${whatsappDigits}` : whatsappDigits;
  const whatsappText = encodeURIComponent(
    `Olá ${partnerName}, o seu saque de comissão de ${formatCurrency(withdrawal.amount, currency)} foi pago em ${formatDatePT(withdrawal.paymentDate)} (ref. ${withdrawal.paymentReference}). Obrigado pela parceria!`
  );

  return (
    <Modal open={Boolean(withdrawal)} onClose={onClose} wide title="Comprovativo de Saque de Comissão" subtitle="Pronto a imprimir, enviar ao parceiro e arquivar no sistema.">
      <div className="partner-report-print rounded-xl border border-[#E8EBEF] bg-white p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#172B4D]">{dataset.workspace.name || 'SCI'}</h3>
            <p className="mt-0.5 text-xs text-[#5E6C84]">Comprovativo de levantamento de comissão de parceiro</p>
          </div>
          <div className="text-right text-xs leading-5 text-[#5E6C84]">
            <p className="font-mono-num">Saque #{withdrawal.id.slice(-6).toUpperCase()}</p>
            <p>Emitido em {formatDatePT(withdrawal.confirmedAt || withdrawal.paymentDate)}</p>
          </div>
        </div>

        <div className="mt-4 rounded-lg bg-[#F7F8FA] px-3 py-2 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6B778C]">Valor pago ao parceiro</p>
          <p className="font-mono-num text-2xl font-bold tabular-nums text-[#0F7A43]">{formatCurrency(withdrawal.amount, currency)}</p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
          <Row label="Parceiro" value={partnerName} />
          <Row label="Estado" value="Pago e confirmado" />
          <Row label="Data do pedido" value={formatDatePT(withdrawal.requestDate)} />
          <Row label="Pedido registado por" value={requestedBy} />
          <Row label="Data do pagamento" value={formatDatePT(withdrawal.paymentDate)} />
          <Row label="Código / referência" value={withdrawal.paymentReference} />
          <Row label="Método de pagamento" value={PAYMENT_METHOD_LABELS[withdrawal.paymentMethod] ?? withdrawal.paymentMethod} />
          <Row label="Confirmado por" value={confirmedBy} />
          <Row label="Recebimento" value={PAYOUT_METHOD_LABELS[withdrawal.payoutMethod] ?? withdrawal.payoutMethod} />
          <Row label="Titular da conta" value={withdrawal.accountHolder || partnerName} />
          {withdrawal.payoutMethod === 'transferencia' ? (
            <>
              <Row label="Banco" value={withdrawal.bankName} />
              <Row label="Conta / IBAN" value={withdrawal.iban || withdrawal.accountNumber} />
            </>
          ) : (
            <Row label="Telefone Multicaixa Express" value={withdrawal.multicaixaPhone} />
          )}
          <Row label="Saldo disponível à data do pedido" value={formatCurrency(withdrawal.availableBalanceAtRequest, currency)} />
          <Row label="Comprovativo carregado" value={withdrawal.paymentProofName || '—'} />
        </div>

        {associatedSales.length > 0 && (
          <div className="mt-4">
            <h4 className="text-xs font-bold uppercase tracking-wide text-[#6B778C]">Vendas associadas a este saque</h4>
            <table className="mt-2 w-full text-xs">
              <thead>
                <tr className="border-b border-[#E8EBEF] text-left text-[10px] uppercase tracking-wide text-[#6B778C]">
                  <th className="py-1.5 pr-2">Venda</th>
                  <th className="py-1.5 pr-2">Data</th>
                  <th className="py-1.5 pr-2 text-right">Valor da venda</th>
                  <th className="py-1.5 text-right">Comissão (20%)</th>
                </tr>
              </thead>
              <tbody>
                {associatedSales.map((s) => (
                  <tr key={s.id} className="border-b border-[#F1F3F6]">
                    <td className="py-1.5 pr-2 font-mono-num font-semibold text-[#172B4D]">{s.saleNumber}</td>
                    <td className="py-1.5 pr-2 text-[#6B778C]">{formatDatePT(s.saleDate)}</td>
                    <td className="py-1.5 pr-2 text-right tabular-nums">{formatCurrency(s.finalAmount, currency)}</td>
                    <td className="py-1.5 text-right font-mono-num font-bold tabular-nums text-[#F96326]">
                      {formatCurrency(s.finalAmount * PARTNER_COMMISSION_RATE, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-right text-xs text-[#5E6C84]">
              Comissão das vendas associadas: <strong className="font-mono-num text-[#172B4D]">{formatCurrency(salesCommission, currency)}</strong>
            </p>
          </div>
        )}

        {withdrawal.notes && <p className="mt-3 text-xs leading-5 text-[#5E6C84]">Notas: {withdrawal.notes}</p>}

        <div className="mt-8 grid grid-cols-2 gap-8 text-center text-xs text-[#5E6C84]">
          <div>
            <div className="border-t border-[#172B4D] pt-1.5">O Parceiro</div>
          </div>
          <div>
            <div className="border-t border-[#172B4D] pt-1.5">{dataset.workspace.name || 'SCI'}</div>
          </div>
        </div>
      </div>

      <div className="partner-report-no-print mt-4 flex flex-wrap justify-end gap-2">
        {whatsappNumber.length >= 9 && (
          <a
            href={`https://wa.me/${whatsappNumber}?text=${whatsappText}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E8EBEF] bg-white px-3.5 py-2 text-sm font-medium text-[#252A34] hover:bg-[#F7F8FA]"
          >
            Enviar por WhatsApp
          </a>
        )}
        <GhostButton onClick={onClose}>Fechar</GhostButton>
        <PrimaryButton onClick={() => window.print()}>
          <span className="inline-flex items-center gap-1.5"><Printer className="h-4 w-4" /> Imprimir comprovativo</span>
        </PrimaryButton>
      </div>
    </Modal>
  );
}
