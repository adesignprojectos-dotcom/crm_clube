import React, { useEffect, useMemo, useState } from 'react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency, todayISO } from '../../lib/formatters';
import { FieldLabel, GhostButton, Modal, PrimaryButton, inputClassName } from '../../components/ui/Primitives';
import { getPartnerAvailableBalance, getWithdrawalRequestValidationError } from '../partners/rules';

const emptyForm = (currentMemberId: string) => ({
  partnerContactId: '',
  amount: '',
  requestDate: todayISO(),
  requestedByMemberId: currentMemberId,
  notes: '',
});

/**
 * Fase 1: requisição simples de saque (fica a aguardar pagamento).
 * Não pede dados de identificação — no primeiro saque, esses dados são
 * solicitados na fase pré-pagamento, antes de registar o pagamento.
 */
export function WithdrawalRequestModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { dataset, createCommissionWithdrawal } = useCRM();
  const [form, setForm] = useState(() => emptyForm(dataset?.currentMember.id ?? ''));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const partners = useMemo(() => {
    const partnerIds = new Set(
      (dataset?.contactRelationships ?? [])
        .filter((r) => r.relationshipType === 'parceiro')
        .map((r) => r.contactId)
    );
    return (dataset?.contacts ?? []).filter((c) => !c.archived && partnerIds.has(c.id));
  }, [dataset?.contacts, dataset?.contactRelationships]);

  useEffect(() => {
    if (open) {
      setForm(emptyForm(dataset?.currentMember.id ?? ''));
      setError('');
      setSubmitting(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!dataset) return null;
  const currency = dataset.workspace.currency || 'AOA';
  const available = form.partnerContactId
    ? getPartnerAvailableBalance(dataset.sales, dataset.commissionPayments, dataset.commissionWithdrawals ?? [], form.partnerContactId)
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = getWithdrawalRequestValidationError(
      { partnerContactId: form.partnerContactId, amount: Number(form.amount) || 0 },
      { isFirstWithdrawal: false, availableBalance: available }
    );
    if (validationError) {
      setError(validationError);
      return;
    }
    setSubmitting(true);
    setError('');
    const created = await createCommissionWithdrawal({
      partnerContactId: form.partnerContactId,
      amount: Number(form.amount) || 0,
      requestDate: form.requestDate,
      requestedByMemberId: form.requestedByMemberId || dataset.currentMember.id,
      notes: form.notes,
    });
    setSubmitting(false);
    if (created) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nova Requisição de Saque"
      subtitle="Registe o pedido do parceiro. A requisição fica a aguardar pagamento."
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel required>Parceiro</FieldLabel>
            <select
              required
              className={inputClassName}
              value={form.partnerContactId}
              onChange={(e) => setForm({ ...form, partnerContactId: e.target.value, amount: '' })}
            >
              <option value="">Seleccione o parceiro...</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>{p.fullName}</option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel>Quem está a fazer a requisição</FieldLabel>
            <select
              className={inputClassName}
              value={form.requestedByMemberId}
              onChange={(e) => setForm({ ...form, requestedByMemberId: e.target.value })}
            >
              {dataset.members.map((m) => (
                <option key={m.id} value={m.id}>{m.fullName}</option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel required>Data do pedido</FieldLabel>
            <input
              required
              type="date"
              className={inputClassName}
              value={form.requestDate}
              onChange={(e) => setForm({ ...form, requestDate: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel required>Valor a levantar ({currency})</FieldLabel>
            <input
              required
              type="number"
              min="1"
              step="0.01"
              max={available > 0 ? available : undefined}
              className={inputClassName}
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder={form.partnerContactId ? '0,00' : 'Seleccione primeiro o parceiro'}
            />
          </div>
        </div>

        {form.partnerContactId && (
          <p className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] px-3 py-2 text-xs text-[#5E6C84]">
            Saldo disponível:{' '}
            <strong className="font-mono-num text-[#0F7A43]">{formatCurrency(available, currency)}</strong>
            {' '}· Se for o primeiro saque, os dados de identificação serão solicitados antes do pagamento.
          </p>
        )}

        <div>
          <FieldLabel>Observações</FieldLabel>
          <textarea rows={2} className={inputClassName} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>

        {error && (
          <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#B91C1C]">{error}</p>
        )}

        <div className="flex justify-end gap-2">
          <GhostButton onClick={onClose}>Cancelar</GhostButton>
          <PrimaryButton type="submit" disabled={submitting || !form.partnerContactId}>
            {submitting ? 'A registar...' : 'Registar requisição'}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}
