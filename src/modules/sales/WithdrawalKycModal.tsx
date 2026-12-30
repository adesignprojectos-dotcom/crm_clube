import React, { useEffect, useState } from 'react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency } from '../../lib/formatters';
import { GhostButton, Modal, PrimaryButton } from '../../components/ui/Primitives';
import { getWithdrawalRequestValidationError } from '../partners/rules';
import type { CommissionWithdrawal } from '../../types/crm';
import { emptyWithdrawalKycForm, WithdrawalKycFields, type WithdrawalKycFormValues } from './WithdrawalKycForm';

/**
 * Fase 2 (pré-pagamento), apenas quando o parceiro ainda não tem dados completos:
 * formulário obrigatório A–D do primeiro saque. Guardar NÃO paga o saque —
 * a requisição fica "Dados completos — aguarda pagamento".
 */
export function WithdrawalKycModal({
  withdrawal,
  onClose,
  onSaved,
}: {
  withdrawal: CommissionWithdrawal | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { dataset, completeCommissionWithdrawalKyc } = useCRM();
  const [form, setForm] = useState<WithdrawalKycFormValues>(emptyWithdrawalKycForm);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!withdrawal || !dataset) return;
    const contact = dataset.contacts.find((c) => c.id === withdrawal.partnerContactId);
    const prior = [...(dataset.commissionWithdrawals ?? [])]
      .filter((w) => w.partnerContactId === withdrawal.partnerContactId && w.biNumber)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    const base = prior ?? withdrawal;
    setForm({
      fullNameIdentity: base.fullNameIdentity || contact?.fullName || '',
      birthDate: base.birthDate || '',
      biNumber: base.biNumber || '',
      biIssueDate: base.biIssueDate || '',
      biExpiryDate: base.biExpiryDate || '',
      province: base.province || contact?.province || '',
      municipality: base.municipality || contact?.municipality || '',
      address: base.address || contact?.address || '',
      phone: base.phone || contact?.phone || '',
      whatsapp: base.whatsapp || contact?.whatsapp || contact?.phone || '',
      email: base.email || contact?.email || '',
      payoutMethod: base.payoutMethod || 'transferencia',
      accountHolder: base.accountHolder || base.fullNameIdentity || contact?.fullName || '',
      bankName: base.bankName || '',
      accountNumber: base.accountNumber || '',
      iban: base.iban || '',
      multicaixaPhone: base.multicaixaPhone || '',
      partnerPhotoName: base.partnerPhotoName || '',
      partnerPhotoDataUrl: base.partnerPhotoDataUrl || '',
      biDocumentName: base.biDocumentName || '',
      biDocumentDataUrl: base.biDocumentDataUrl || '',
      truthConfirmed: base.truthConfirmed || false,
      termsAccepted: base.termsAccepted || false,
    });
    setError('');
    setSubmitting(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withdrawal?.id]);

  if (!dataset || !withdrawal) return null;
  const currency = dataset.workspace.currency || 'AOA';
  const partnerName = dataset.contacts.find((c) => c.id === withdrawal.partnerContactId)?.fullName ?? 'Parceiro';
  const set = (patch: Partial<WithdrawalKycFormValues>) => setForm((prev) => ({ ...prev, ...patch }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = getWithdrawalRequestValidationError(
      { ...form, partnerContactId: withdrawal.partnerContactId, amount: withdrawal.amount },
      { isFirstWithdrawal: true, availableBalance: withdrawal.amount }
    );
    if (validationError) {
      setError(validationError);
      return;
    }
    setSubmitting(true);
    setError('');
    const saved = await completeCommissionWithdrawalKyc(withdrawal.id, form);
    setSubmitting(false);
    if (saved) {
      onClose();
      onSaved();
    }
  };

  return (
    <Modal
      open={Boolean(withdrawal)}
      onClose={onClose}
      wide
      title="Dados do Primeiro Saque"
      subtitle={`Complete as secções A–D de ${partnerName} (${formatCurrency(withdrawal.amount, currency)}). Guardar estes dados não efectua o pagamento — só o habilita.`}
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <WithdrawalKycFields form={form} onPatch={set} onFileError={setError} />

        {error && (
          <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#B91C1C]">{error}</p>
        )}

        <div className="flex justify-end gap-2">
          <GhostButton onClick={onClose}>Cancelar</GhostButton>
          <PrimaryButton type="submit" disabled={submitting}>
            {submitting ? 'A guardar...' : 'Guardar dados (sem pagar)'}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}
