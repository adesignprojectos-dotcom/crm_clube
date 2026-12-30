import { formatDatePT } from '../../lib/formatters';

export type SalesPeriod = 'mes' | '30d' | '90d' | 'tudo' | 'personalizado';

export interface DateRange {
  from: string;
  to: string;
}

export const SALES_PERIODS: ReadonlyArray<{ id: SalesPeriod; label: string }> = [
  { id: 'mes', label: 'Mês atual' },
  { id: '30d', label: 'Últimos 30 dias' },
  { id: '90d', label: 'Últimos 90 dias' },
  { id: 'tudo', label: 'Todo o histórico' },
  { id: 'personalizado', label: 'Personalizado' },
];

export function shiftISODate(dateISO: string, days: number): string {
  const d = new Date(`${dateISO}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function salesPeriodRange(
  period: SalesPeriod,
  today: string,
  customFrom: string,
  customTo: string
): DateRange {
  switch (period) {
    case 'mes':
      return { from: `${today.slice(0, 8)}01`, to: today };
    case '30d':
      return { from: shiftISODate(today, -29), to: today };
    case '90d':
      return { from: shiftISODate(today, -89), to: today };
    case 'personalizado':
      return { from: customFrom || today, to: customTo || customFrom || today };
    case 'tudo':
      return { from: '1970-01-01', to: '2999-12-31' };
  }
}

export function previousPeriodRange(range: DateRange): DateRange {
  const spanDays = Math.max(
    1,
    Math.round(
      (new Date(`${range.to}T00:00:00Z`).getTime() - new Date(`${range.from}T00:00:00Z`).getTime()) / 86_400_000
    ) + 1
  );
  return { from: shiftISODate(range.from, -spanDays), to: shiftISODate(range.from, -1) };
}

export function inDateRange(dateISO: string | undefined | null, range: DateRange): boolean {
  const d = (dateISO || '').slice(0, 10);
  if (!d) return false;
  return d >= range.from && d <= range.to;
}

export function daysSinceISO(dateISO: string | undefined | null, today: string): number {
  const d = (dateISO || '').slice(0, 10);
  if (!d) return 0;
  return Math.max(0, Math.round((new Date(`${today}T00:00:00Z`).getTime() - new Date(`${d}T00:00:00Z`).getTime()) / 86_400_000));
}

export function shortDatePT(dateStr: string): string {
  return formatDatePT(dateStr).replace(/ de \d{4}/, '');
}

export const WITHDRAWAL_STATUS_META: Record<string, { label: string; pillClass: string }> = {
  pendente: { label: 'Aguarda pagamento', pillClass: 'bg-[#FEF3C7] text-[#92400E]' },
  validada: { label: 'Dados completos — aguarda pagamento', pillClass: 'bg-[#E8EFFF] text-[#2B509E]' },
  paga: { label: 'Paga', pillClass: 'bg-[#E6F7EE] text-[#0F7A43]' },
  cancelada: { label: 'Cancelada', pillClass: 'bg-[#F3F4F6] text-[#6B7280]' },
};

export const PAYOUT_METHOD_LABELS: Record<string, string> = {
  transferencia: 'Transferência bancária',
  multicaixa_express: 'Multicaixa Express',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  transferencia: 'Transferência',
  multicaixa: 'Multicaixa',
  dinheiro: 'Dinheiro',
  cartao: 'Cartão',
  outro: 'Outro',
};

export const SALE_STATUS_LABELS: Record<string, string> = {
  pendente: 'Pendente',
  parcial: 'Parcial',
  pago: 'Pago',
  cancelada: 'Cancelada',
};

export function salePendingAmount(sale: { finalAmount: number; paidAmount: number }): number {
  return Math.max(0, sale.finalAmount - sale.paidAmount);
}
