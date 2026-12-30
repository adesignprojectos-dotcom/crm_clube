import React, { useEffect, useMemo, useState } from 'react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency, formatDatePT, MAX_UPLOAD_FILE_BYTES, readFileAsDataUrl, todayISO } from '../../lib/formatters';
import { FieldLabel, GhostButton, Modal, PrimaryButton, inputClassName } from '../../components/ui/Primitives';
import { PARTNER_COMMISSION_RATE } from '../partners/rules';
import { PAYMENT_METHOD_LABELS, PAYOUT_METHOD_LABELS } from './salesUtils';
import type { CommissionPayment, CommissionWithdrawal } from '../../types/crm';

export function WithdrawalConfirmModal({
  withdrawal,
  onClose,
  onConfirmed,
}: {
  withdrawal: CommissionWithdrawal | null;
  onClose: () => void;
  onConfirmed: (withdrawal: CommissionWithdrawal) => void;
}) {
  const { dataset, confirmCommissionWithdrawal } = useCRM();
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [paymentMethod, setPaymentMethod] = useState<CommissionPayment['method']>('transferencia');
  const [paymentReference, setPaymentReference] = useState('');
  const [proofName, setProofName] = useState('');
  const [proofDataUrl, setProofDataUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedSaleIds, setSelectedSaleIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const partnerSales = useMemo(() => {
    if (!withdrawal) return [];
    return (dataset?.sales ?? [])
      .filter((s) => s.referredByContactId === withdrawal.partnerContactId && s.status === 'pago')
      .sort((a, b) => a.saleDate.localeCompare(b.saleDate));
  }, [dataset?.sales, withdrawal]);

  useEffect(() => {
    if (!withdrawal) return;
    setPaymentDate(todayISO());
    setPaymentMethod(withdrawal.payoutMethod === 'multicaixa_express' ? 'multicaixa' : 'transferencia');
    setPaymentReference('');
    setProofName('');
    setProofDataUrl('');
    setNotes(withdrawal.notes || '');
    setError('');
    setSubmitting(false);
    // Pré-selecciona vendas (mais antigas primeiro) até cobrir o valor do saque.
    let remaining = withdrawal.amount;
    const picked: string[] = [];
    for (const sale of partnerSales) {
      if (remaining <= 0) break;
      picked.push(sale.id);
      remaining -= sale.finalAmount * PARTNER_COMMISSION_RATE;
    }
    setSelectedSaleIds(picked);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withdrawal?.id]);

  if (!dataset || !withdrawal) return null;
  const currency = dataset.workspace.currency || 'AOA';
  const partnerName = dataset.contacts.find((c) => c.id === withdrawal.partnerContactId)?.fullName ?? 'Parceiro';
  const selectedCommission = partnerSales
    .filter((s) => selectedSaleIds.includes(s.id))
    .reduce((sum, s) => sum + s.finalAmount * PARTNER_COMMISSION_RATE, 0);
  const handleProof = async (file?: File | null) => {
    if (!file) return;
    if (file.size > MAX_UPLOAD_FILE_BYTES) {
      setError('O comprovativo excede 2 MB. Reduza o tamanho do ficheiro.');
      return;
    }
    const { name, dataUrl } = await readFileAsDataUrl(file);
    setProofName(name);
    setProofDataUrl(dataUrl);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentReference.trim()) {
      setError('Indique o código/referência do pagamento.');
      return;
    }
    setSubmitting(true);
    setError('');
    const confirmed = await confirmCommissionWithdrawal(withdrawal.id, {
      paymentDate,
      paymentMethod,
      paymentReference: paymentReference.trim(),
      paymentProofName: proofName,
      paymentProofDataUrl: proofDataUrl,
      associatedSaleIds: selectedSaleIds,
      notes,
    });
    setSubmitting(false);
    if (confirmed) {
      onClose();
      onConfirmed(confirmed);
    }
  };

  return (
    <Modal
      open={Boolean(withdrawal)}
      onClose={onClose}
      wide
      title="Confirmar Pagamento do Saque"
      subtitle="Carregue o comprovativo e o código do pagamento para concluir a requisição."
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] px-3 py-2 text-xs leading-5 text-[#5E6C84]">
          <p>
            Parceiro: <strong className="text-[#172B4D]">{partnerName}</strong> · Valor:{' '}
            <strong className="font-mono-num text-[#172B4D]">{formatCurrency(withdrawal.amount, currency)}</strong> · Pedido em{' '}
            {formatDatePT(withdrawal.requestDate)}
          </p>
          <p>
            Recebimento: {PAYOUT_METHOD_LABELS[withdrawal.payoutMethod] ?? withdrawal.payoutMethod} · Titular:{' '}
            {withdrawal.accountHolder || partnerName}
            {withdrawal.payoutMethod === 'transferencia'
              ? ` · ${withdrawal.bankName || ''} ${withdrawal.iban || withdrawal.accountNumber || ''}`.trim()
              : ` · ${withdrawal.multicaixaPhone || ''}`}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel required>Data do pagamento</FieldLabel>
            <input type="date" required className={inputClassName} value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
          </div>
          <div>
            <FieldLabel>Método do pagamento</FieldLabel>
            <select
              className={inputClassName}
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as CommissionPayment['method'])}
            >
              {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <FieldLabel required>Código / referência do pagamento</FieldLabel>
            <input
              required
              className={inputClassName}
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder="Ex: TRF-2026-000123 ou código Multicaixa Express"
            />
          </div>
          <div className="sm:col-span-2">
            <FieldLabel>Comprovativo do pagamento</FieldLabel>
            <input type="file" accept="image/*,.pdf" className={inputClassName} onChange={(e) => void handleProof(e.target.files?.[0])} />
            {proofName && <p className="mt-1 text-xs text-[#5E6C84]">Ficheiro: {proofName}</p>}
          </div>
        </div>

        <div>
          <FieldLabel>
            Vendas associadas a este saque ({selectedSaleIds.length} seleccionada(s) · comissão {formatCurrency(selectedCommission, currency)})
          </FieldLabel>
          <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-[#E8EBEF] p-2">
            {partnerSales.length === 0 && <p className="px-1 py-2 text-xs text-[#9CA3AF]">Sem vendas pagas associadas a este parceiro.</p>}
            {partnerSales.map((s) => (
              <label key={s.id} className="flex items-center gap-2 rounded px-1 py-1 text-xs hover:bg-[#F7F8FA]">
                <input
                  type="checkbox"
                  checked={selectedSaleIds.includes(s.id)}
                  onChange={(e) =>
                    setSelectedSaleIds((prev) => (e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)))
                  }
                />
                <span className="font-mono-num font-semibold text-[#172B4D]">{s.saleNumber}</span>
                <span className="text-[#6B778C]">{formatDatePT(s.saleDate)}</span>
                <span className="ml-auto font-mono-num font-bold tabular-nums text-[#F96326]">
                  {formatCurrency(s.finalAmount * PARTNER_COMMISSION_RATE, currency)}
                </span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <FieldLabel>Observações</FieldLabel>
          <textarea rows={2} className={inputClassName} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        {error && (
          <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#B91C1C]">{error}</p>
        )}

        <div className="flex justify-end gap-2">
          <GhostButton onClick={onClose}>Cancelar</GhostButton>
          <PrimaryButton type="submit" disabled={submitting}>
            {submitting ? 'A confirmar...' : 'Confirmar pagamento e gerar comprovativo'}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}
