import React, { useState } from 'react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency, todayISO } from '../../lib/formatters';
import { FieldLabel, GhostButton, Modal, PrimaryButton, inputClassName } from '../../components/ui/Primitives';
import type { Payment, Sale } from '../../types/crm';
import { PAYMENT_METHOD_LABELS, salePendingAmount } from './salesUtils';

export function PaymentModal({
  sale,
  open,
  onClose,
}: {
  sale: Sale | null;
  open: boolean;
  onClose: () => void;
}) {
  const { registerPayment } = useCRM();
  const [form, setForm] = useState({
    amount: '',
    paymentDate: todayISO(),
    method: 'transferencia' as Payment['method'],
    reference: '',
    notes: '',
  });

  React.useEffect(() => {
    if (sale) {
      setForm({
        amount: String(salePendingAmount(sale)),
        paymentDate: todayISO(),
        method: 'transferencia',
        reference: '',
        notes: '',
      });
    }
  }, [sale]);

  if (!sale) return null;
  const pending = salePendingAmount(sale);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Registar Pagamento — ${sale.saleNumber}`}
      subtitle={`Saldo em dívida: ${formatCurrency(pending, sale.currency)}`}
    >
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          await registerPayment({
            saleId: sale.id,
            amount: Number(form.amount) || 0,
            paymentDate: form.paymentDate,
            method: form.method,
            reference: form.reference,
            notes: form.notes,
          });
          onClose();
        }}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="pay-amount" required>Valor a registar ({sale.currency})</FieldLabel>
            <input
              id="pay-amount"
              required
              type="number"
              min="1"
              step="0.01"
              className={inputClassName}
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel htmlFor="pay-date" required>Data do pagamento</FieldLabel>
            <input
              id="pay-date"
              required
              type="date"
              className={inputClassName}
              value={form.paymentDate}
              onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel htmlFor="pay-method">Método</FieldLabel>
            <select
              id="pay-method"
              className={inputClassName}
              value={form.method}
              onChange={(e) => setForm({ ...form, method: e.target.value as Payment['method'] })}
            >
              {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="pay-ref">Referência / Comprovativo</FieldLabel>
            <input
              id="pay-ref"
              className={inputClassName}
              placeholder="Ex: TRF-2026-881"
              value={form.reference}
              onChange={(e) => setForm({ ...form, reference: e.target.value })}
            />
          </div>
        </div>
        <div>
          <FieldLabel htmlFor="pay-notes">Observações</FieldLabel>
          <input
            id="pay-notes"
            className={inputClassName}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>
        <div className="flex justify-end gap-2">
          <GhostButton onClick={onClose}>Cancelar</GhostButton>
          <PrimaryButton type="submit">Confirmar Recebimento</PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}
