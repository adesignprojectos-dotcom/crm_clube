import type { CommissionPayment, CommissionWithdrawal, ContactRelationship, PartnerJourneyStage, Sale } from '../../types/crm';

export const PARTNER_COMMISSION_RATE = 0.2;

export const PARTNER_JOURNEY_STAGES: Array<{ key: PartnerJourneyStage; label: string }> = [
  { key: 'cadastrar', label: 'Cadastro' },
  { key: 'acolher', label: 'Acolhimento' },
  { key: 'integrar', label: 'Integração' },
  { key: 'preparar', label: 'Preparação' },
  { key: 'capacitar', label: 'Capacitação' },
  { key: 'activar', label: 'Ativação' },
  { key: 'primeira_venda', label: 'Primeira venda' },
  { key: 'desenvolver', label: 'Desenvolvimento' },
  { key: 'fidelizar', label: 'Fidelização' },
  { key: 'validar_migracao', label: 'Etapa por validar' },
];

export function isPartnerJourneyStage(value: string): value is PartnerJourneyStage {
  return PARTNER_JOURNEY_STAGES.some((stage) => stage.key === value);
}

export function isPartnerReadyForActivation(
  relationship: Pick<ContactRelationship, 'registrationValidated' | 'integrationCompleted' | 'preparationCompleted' | 'trainingCompleted'>
): boolean {
  return Boolean(
    relationship.registrationValidated &&
      relationship.integrationCompleted &&
      relationship.preparationCompleted &&
      relationship.trainingCompleted
  );
}

export function calculatePartnerCommissions(sales: Sale[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const sale of sales) {
    if (
      sale.status !== 'pago' ||
      !sale.referredByContactId ||
      sale.finalAmount <= 0 ||
      sale.paidAmount + 0.005 < sale.finalAmount
    ) {
      continue;
    }
    totals.set(
      sale.referredByContactId,
      (totals.get(sale.referredByContactId) || 0) + sale.finalAmount * PARTNER_COMMISSION_RATE
    );
  }
  return totals;
}

export function isFirstCommissionWithdrawal(withdrawals: CommissionWithdrawal[], partnerContactId: string): boolean {
  return !withdrawals.some((w) => w.partnerContactId === partnerContactId);
}

/**
 * O parceiro já tem os dados de identificação/recebimento guardados (fase 2
 * concluída numa requisição anterior)? Se sim, pode ir directo ao pagamento.
 */
export function hasCompletedWithdrawalIdentity(withdrawals: CommissionWithdrawal[], partnerContactId: string): boolean {
  return withdrawals.some(
    (w) =>
      w.partnerContactId === partnerContactId &&
      String(w.biNumber || '').trim() !== '' &&
      String(w.fullNameIdentity || '').trim() !== ''
  );
}

/**
 * Saldo disponível para um novo saque: comissão apurada (20% das vendas pagas)
 * menos pagamentos já confirmados e menos saques pendentes (reservados).
 */
export function getPartnerAvailableBalance(
  sales: Sale[],
  commissionPayments: CommissionPayment[],
  withdrawals: CommissionWithdrawal[],
  partnerContactId: string
): number {
  const accrued = calculatePartnerCommissions(sales).get(partnerContactId) ?? 0;
  const paid = commissionPayments
    .filter((p) => p.partnerContactId === partnerContactId)
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const reserved = withdrawals
    .filter((w) => w.partnerContactId === partnerContactId && (w.status === 'pendente' || w.status === 'validada'))
    .reduce((sum, w) => sum + (Number(w.amount) || 0), 0);
  return Math.max(0, accrued - paid - reserved);
}

export interface WithdrawalRequestInput {
  partnerContactId: string;
  amount: number;
  fullNameIdentity?: string;
  birthDate?: string;
  biNumber?: string;
  biIssueDate?: string;
  biExpiryDate?: string;
  province?: string;
  municipality?: string;
  address?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  payoutMethod?: string;
  accountHolder?: string;
  bankName?: string;
  accountNumber?: string;
  iban?: string;
  multicaixaPhone?: string;
  biDocumentDataUrl?: string;
  truthConfirmed?: boolean;
  termsAccepted?: boolean;
}

/**
 * Valida uma requisição de saque. No primeiro saque do parceiro são obrigatórios
 * os dados de identificação (A), contactos (B), recebimento (C) e confirmações (D).
 * Devolve a mensagem de erro ou null quando válido.
 */
export function getWithdrawalRequestValidationError(
  input: WithdrawalRequestInput,
  context: { isFirstWithdrawal: boolean; availableBalance: number }
): string | null {
  if (!input.partnerContactId) return 'Seleccione o parceiro.';
  if (!Number.isFinite(input.amount) || input.amount <= 0) return 'Indique um valor de saque positivo.';
  if (input.amount > context.availableBalance + 0.005) {
    return 'O valor excede o saldo disponível do parceiro.';
  }
  if (!context.isFirstWithdrawal) return null;

  const missing = (value?: string) => !String(value || '').trim();
  if (
    missing(input.fullNameIdentity) || missing(input.birthDate) || missing(input.biNumber) ||
    missing(input.biIssueDate) || missing(input.biExpiryDate) || missing(input.province) ||
    missing(input.municipality) || missing(input.address)
  ) {
    return 'Primeiro saque: complete a secção A (identificação pessoal).';
  }
  if (missing(input.phone) || missing(input.whatsapp) || missing(input.email)) {
    return 'Primeiro saque: complete a secção B (contactos).';
  }
  if (input.payoutMethod !== 'transferencia' && input.payoutMethod !== 'multicaixa_express') {
    return 'Primeiro saque: indique o método de recebimento.';
  }
  if (missing(input.accountHolder)) {
    return 'Primeiro saque: indique o nome do titular da conta.';
  }
  if (input.payoutMethod === 'transferencia') {
    if (missing(input.bankName)) return 'Primeiro saque: indique o banco.';
    if (missing(input.accountNumber) && missing(input.iban)) {
      return 'Primeiro saque: indique o número de conta ou o IBAN.';
    }
  } else if (missing(input.multicaixaPhone)) {
    return 'Primeiro saque: indique o telefone associado ao Multicaixa Express.';
  }
  if (!input.biDocumentDataUrl) {
    return 'Primeiro saque: carregue a fotografia ou cópia do Bilhete de Identidade.';
  }
  if (!input.truthConfirmed) {
    return 'Primeiro saque: confirme que os dados fornecidos são verdadeiros.';
  }
  if (!input.termsAccepted) {
    return 'Primeiro saque: aceite os termos e condições de levantamento de comissões.';
  }
  return null;
}

export function isPartnerActive(relationships: ContactRelationship[], contactId: string): boolean {
  return relationships.some(
    (relationship) =>
      relationship.contactId === contactId &&
      relationship.relationshipType === 'parceiro' &&
      relationship.status === 'activo'
  );
}

export function isPartner(relationships: ContactRelationship[], contactId: string): boolean {
  return relationships.some(
    (relationship) =>
      relationship.contactId === contactId &&
      relationship.relationshipType === 'parceiro'
  );
}

export function getPartnerReferralValidationError(
  relationships: ContactRelationship[],
  partnerContactId: string,
  clientContactId: string
): string | null {
  if (partnerContactId === clientContactId) return 'O parceiro não pode indicar a si próprio.';
  if (!isPartner(relationships, partnerContactId)) return 'A indicação só pode ser registada por um parceiro.';
  return null;
}
