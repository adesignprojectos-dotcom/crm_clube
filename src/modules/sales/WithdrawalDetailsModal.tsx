import React from 'react';
import { HandCoins, ReceiptText, UserCheck, XCircle } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency, formatDatePT } from '../../lib/formatters';
import { GhostButton, Modal, PrimaryButton, SecondaryButton } from '../../components/ui/Primitives';
import { PARTNER_COMMISSION_RATE } from '../partners/rules';
import { PAYMENT_METHOD_LABELS, PAYOUT_METHOD_LABELS, WITHDRAWAL_STATUS_META } from './salesUtils';
import type { CommissionWithdrawal } from '../../types/crm';

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#F1F3F6] py-1.5 text-xs">
      <span className="font-semibold text-[#6B778C]">{label}</span>
      <span className="text-right font-medium text-[#172B4D]">{value || '—'}</span>
    </div>
  );
}

function isImageRef(value?: string): boolean {
  if (!value) return false;
  return value.startsWith('data:image') || /\.(png|jpe?g|webp)(\?|$)/i.test(value);
}

function DocumentPreview({ value, alt }: { value?: string; alt: string }) {
  if (!value) return null;
  if (isImageRef(value)) {
    return <img src={value} alt={alt} className="mt-2 max-h-40 rounded-lg border border-[#E8EBEF] object-contain" />;
  }
  return (
    <p className="mt-2 text-xs">
      <a href={value} target="_blank" rel="noreferrer" className="font-semibold text-[#315AA6] underline">
        Abrir documento (PDF)
      </a>
    </p>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const hasChildren = React.Children.count(children) > 0;
  if (!hasChildren) return null;
  return (
    <div>
      <h3 className="mb-1 mt-4 text-xs font-bold uppercase tracking-wide text-[#6B778C]">{title}</h3>
      {children}
    </div>
  );
}

export function WithdrawalDetailsModal({
  withdrawal,
  canManage,
  onClose,
  onCompleteKyc,
  onRegisterPayment,
  onShowReceipt,
  onCancel,
}: {
  withdrawal: CommissionWithdrawal | null;
  canManage: boolean;
  onClose: () => void;
  onCompleteKyc: (withdrawal: CommissionWithdrawal) => void;
  onRegisterPayment: (withdrawal: CommissionWithdrawal) => void;
  onShowReceipt: (withdrawal: CommissionWithdrawal) => void;
  onCancel: (withdrawal: CommissionWithdrawal) => void;
}) {
  const { dataset } = useCRM();
  if (!dataset || !withdrawal) return null;

  const currency = dataset.workspace.currency || 'AOA';
  const partner = dataset.contacts.find((c) => c.id === withdrawal.partnerContactId);
  const partnerName = partner?.fullName ?? 'Parceiro';
  const memberName = (id?: string | null) => dataset.members.find((m) => m.id === id)?.fullName ?? '—';
  const meta = WITHDRAWAL_STATUS_META[withdrawal.status] ?? WITHDRAWAL_STATUS_META.pendente;
  const hasIdentity = Boolean(withdrawal.biNumber);
  const associatedSales = (dataset.sales ?? []).filter((s) => withdrawal.associatedSaleIds.includes(s.id));
  const requestTime = withdrawal.createdAt
    ? new Date(withdrawal.createdAt).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
    : '';

  const phaseHint =
    withdrawal.status === 'paga'
      ? 'Pagamento efectivo registado e confirmado com comprovativo.'
      : withdrawal.status === 'cancelada'
        ? 'Requisição cancelada — não será paga.'
        : withdrawal.status === 'validada'
          ? 'Dados completos. Falta apenas registar o pagamento quando o mesmo for efectuado.'
          : hasIdentity
            ? 'Dados reutilizados de requisições anteriores. Pronto para registar o pagamento quando for efectuado.'
            : 'Pode registar o pagamento. Opcionalmente, complete os dados de identificação e recebimento (secções A–D) do 1.º saque.';

  return (
    <Modal open={Boolean(withdrawal)} onClose={onClose} wide title="Detalhes da Requisição de Saque" subtitle={partnerName}>
      <div className="flex flex-wrap items-center gap-3">
        <p className="font-mono-num text-2xl font-bold tabular-nums text-[#172B4D]">{formatCurrency(withdrawal.amount, currency)}</p>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${meta.pillClass}`}>{meta.label}</span>
        {withdrawal.isFirstWithdrawal && (
          <span className="rounded-full bg-[#FFF1E8] px-2.5 py-1 text-[11px] font-bold text-[#F96326]">1.º saque</span>
        )}
      </div>
      <p className="mt-2 rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] px-3 py-2 text-xs leading-5 text-[#5E6C84]">{phaseHint}</p>

      <Section title="Requisição">
        <Row label="Parceiro" value={partnerName} />
        <Row label="Data do pedido" value={`${formatDatePT(withdrawal.requestDate)}${requestTime ? ` às ${requestTime}` : ''}`} />
        <Row label="Registado por" value={memberName(withdrawal.requestedByMemberId)} />
        <Row label="Saldo disponível à data do pedido" value={formatCurrency(withdrawal.availableBalanceAtRequest, currency)} />
        {withdrawal.notes && <Row label="Observações" value={withdrawal.notes} />}
      </Section>

      {hasIdentity && (
        <Section title="Identificação e recebimento (dados guardados)">
          <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            <Row label="Nome completo (documento)" value={withdrawal.fullNameIdentity} />
            <Row label="Data de nascimento" value={formatDatePT(withdrawal.birthDate)} />
            <Row label="Bilhete de Identidade" value={withdrawal.biNumber} />
            <Row label="Validade do BI" value={formatDatePT(withdrawal.biExpiryDate)} />
            <Row label="Província / Município" value={[withdrawal.province, withdrawal.municipality].filter(Boolean).join(' · ')} />
            <Row label="Morada actual" value={withdrawal.address} />
            <Row label="Telefone" value={withdrawal.phone} />
            <Row label="WhatsApp" value={withdrawal.whatsapp} />
            <Row label="E-mail" value={withdrawal.email} />
          </div>
          <div className="mt-2 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            <Row label="Método de recebimento" value={PAYOUT_METHOD_LABELS[withdrawal.payoutMethod] ?? withdrawal.payoutMethod} />
            <Row label="Titular da conta" value={withdrawal.accountHolder} />
            {withdrawal.payoutMethod === 'transferencia' ? (
              <>
                <Row label="Banco" value={withdrawal.bankName} />
                <Row label="Conta" value={withdrawal.accountNumber} />
                <Row label="IBAN" value={withdrawal.iban} />
              </>
            ) : (
              <Row label="Telefone Multicaixa Express" value={withdrawal.multicaixaPhone} />
            )}
          </div>
          {withdrawal.partnerPhotoDataUrl && (
            <div className="mt-2">
              <p className="mb-1 text-xs font-semibold text-[#6B778C]">Fotografia do parceiro{withdrawal.partnerPhotoName ? ` (${withdrawal.partnerPhotoName})` : ''}</p>
              <DocumentPreview value={withdrawal.partnerPhotoDataUrl} alt="Fotografia do parceiro" />
            </div>
          )}
          {withdrawal.biDocumentDataUrl && (
            <div className="mt-2">
              <p className="mb-1 text-xs font-semibold text-[#6B778C]">Cópia do BI{withdrawal.biDocumentName ? ` (${withdrawal.biDocumentName})` : ''}</p>
              <DocumentPreview value={withdrawal.biDocumentDataUrl} alt="Cópia do BI do parceiro" />
            </div>
          )}
        </Section>
      )}

      {withdrawal.status === 'paga' && (
        <Section title="Pagamento">
          <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            <Row label="Data do pagamento" value={formatDatePT(withdrawal.paymentDate)} />
            <Row label="Código / referência" value={withdrawal.paymentReference} />
            <Row label="Método" value={PAYMENT_METHOD_LABELS[withdrawal.paymentMethod] ?? withdrawal.paymentMethod} />
            <Row label="Confirmado por" value={memberName(withdrawal.confirmedByMemberId)} />
            <Row label="Comprovativo carregado" value={withdrawal.paymentProofName || '—'} />
          </div>
          <DocumentPreview value={withdrawal.paymentProofDataUrl} alt="Comprovativo do pagamento" />
          {associatedSales.length > 0 && (
            <div className="mt-3">
              <p className="mb-1 text-xs font-semibold text-[#6B778C]">Vendas associadas</p>
              <div className="space-y-1">
                {associatedSales.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-lg border border-[#ECEEF2] px-3 py-1.5 text-xs">
                    <span className="font-mono-num font-semibold text-[#172B4D]">{s.saleNumber}</span>
                    <span className="text-[#6B778C]">{formatDatePT(s.saleDate)}</span>
                    <span className="font-mono-num font-bold tabular-nums text-[#F96326]">
                      {formatCurrency(s.finalAmount * PARTNER_COMMISSION_RATE, currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Section>
      )}

      <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-[#F1F3F6] pt-4">
        <GhostButton onClick={onClose}>Fechar</GhostButton>
        {withdrawal.status === 'paga' && (
          <PrimaryButton onClick={() => onShowReceipt(withdrawal)}>
            <span className="inline-flex items-center gap-1.5"><ReceiptText className="h-4 w-4" /> Ver comprovativo</span>
          </PrimaryButton>
        )}
        {canManage && (withdrawal.status === 'pendente' || withdrawal.status === 'validada') && (
          <>
            <GhostButton onClick={() => onCancel(withdrawal)}>
              <span className="inline-flex items-center gap-1.5"><XCircle className="h-4 w-4" /> Cancelar requisição</span>
            </GhostButton>
            <PrimaryButton onClick={() => onRegisterPayment(withdrawal)}>
              <span className="inline-flex items-center gap-1.5"><HandCoins className="h-4 w-4" /> Registar pagamento</span>
            </PrimaryButton>
            {withdrawal.status === 'pendente' && !hasIdentity && (
              <GhostButton onClick={() => onCompleteKyc(withdrawal)}>
                <span className="inline-flex items-center gap-1.5"><UserCheck className="h-4 w-4" /> Completar dados do 1.º saque</span>
              </GhostButton>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
