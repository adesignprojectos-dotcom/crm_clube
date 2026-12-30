import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Contact as ContactIcon,
  CreditCard,
  Download,
  LayoutGrid,
  Lock,
  Pencil,
  Plus,
  Receipt,
  SlidersHorizontal,
  SquareKanban,
  Table,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { exportRowsToExcel, formatCurrency, formatDatePT, todayISO } from '../../lib/formatters';
import { EmptyState, Modal, SearchInput } from '../../components/ui/Primitives';
import { PaymentModal } from './PaymentModal';
import {
  PAYMENT_METHOD_LABELS,
  SALE_STATUS_LABELS,
  inDateRange,
  salePendingAmount,
} from './salesUtils';
import type { Contact, Payment, Sale, WorkspaceMember } from '../../types/crm';

const AVATAR_COLORS = [
  'bg-[#FFF1EB] text-[#C2410C]',
  'bg-[#E8EFFF] text-[#2B509E]',
  'bg-[#E6F7EE] text-[#0F7A43]',
  'bg-[#F3E8FF] text-[#6D28D9]',
  'bg-[#CCFBF1] text-[#0F766E]',
];

const STATUS_BADGE_STYLES: Record<Sale['status'], string> = {
  pago: 'bg-[#E6F7EE] text-[#0F7A43]',
  parcial: 'bg-[#E8EFFF] text-[#2B509E]',
  pendente: 'bg-[#FEF3C7] text-[#92400E]',
  cancelada: 'bg-[#F3F4F6] text-[#6B7280]',
};

const STATUS_DOT_STYLES: Record<Sale['status'], string> = {
  pago: 'bg-[#0F9D58]',
  parcial: 'bg-[#3B82F6]',
  pendente: 'bg-[#F59E0B]',
  cancelada: 'bg-[#9CA3AF]',
};

type SalesViewMode = 'cards' | 'tabela' | 'quadro' | 'clientes';

const VIEW_OPTIONS: Array<{ id: SalesViewMode; label: string; icon: React.ReactNode }> = [
  { id: 'cards', label: 'Cartões', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
  { id: 'tabela', label: 'Tabela', icon: <Table className="h-3.5 w-3.5" /> },
  { id: 'quadro', label: 'Quadro por estado', icon: <SquareKanban className="h-3.5 w-3.5" /> },
  { id: 'clientes', label: 'Por cliente', icon: <ContactIcon className="h-3.5 w-3.5" /> },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function SalesList({
  onNewSale,
  onEditSale,
  focusSaleNumber,
}: {
  onNewSale: () => void;
  onEditSale: (sale: Sale) => void;
  focusSaleNumber?: string | null;
}) {
  const { dataset, can, updateSale, deletePayment } = useCRM();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [sellerFilter, setSellerFilter] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = useState<SalesViewMode>('cards');

  const [openId, setOpenId] = useState<string | null>(null);
  const [detailSaleId, setDetailSaleId] = useState<string | null>(null);
  const [paymentSale, setPaymentSale] = useState<Sale | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const PAGE_SIZE = 20;

  const currency = dataset?.workspace.currency || 'AOA';
  const contacts = dataset?.contacts ?? [];
  const members = dataset?.members ?? [];
  const sales = dataset?.sales ?? [];
  const payments = dataset?.payments ?? [];
  const canManage = can('sales.manage');

  const today = todayISO();

  useEffect(() => {
    if (focusSaleNumber) setSearch(focusSaleNumber);
  }, [focusSaleNumber]);

  useEffect(() => {
    setShowAll(false);
    setOpenId(null);
  }, [search, statusFilter, sellerFilter, channelFilter, fromDate, toDate]);

  const contactById = useMemo(() => new Map(contacts.map((c) => [c.id, c])), [contacts]);
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  // Vendas filtradas sem o estado (para calcular contadores das pills de estado)
  const baseFilteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    const range = { from: fromDate || '1970-01-01', to: toDate || '2999-12-31' };
    return sales
      .filter((s) => (!sellerFilter ? true : s.ownerMemberId === sellerFilter))
      .filter((s) =>
        !channelFilter
          ? true
          : channelFilter === 'parceiro'
            ? Boolean(s.referredByContactId)
            : !s.referredByContactId
      )
      .filter((s) => inDateRange(s.saleDate, range))
      .filter((s) => {
        if (!q) return true;
        const contact = contactById.get(s.contactId);
        const seller = s.ownerMemberId ? memberById.get(s.ownerMemberId) : undefined;
        return `${s.saleNumber} ${contact?.fullName ?? ''} ${seller?.fullName ?? ''}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.saleDate.localeCompare(a.saleDate) || b.createdAt.localeCompare(a.createdAt));
  }, [sales, sellerFilter, channelFilter, fromDate, toDate, search, contactById, memberById]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: baseFilteredSales.length, pago: 0, parcial: 0, pendente: 0, cancelada: 0 };
    for (const s of baseFilteredSales) {
      counts[s.status] = (counts[s.status] || 0) + 1;
    }
    return counts;
  }, [baseFilteredSales]);

  const filteredSales = useMemo(
    () => (statusFilter ? baseFilteredSales.filter((s) => s.status === statusFilter) : baseFilteredSales),
    [baseFilteredSales, statusFilter]
  );

  const visibleSales = showAll ? filteredSales : filteredSales.slice(0, PAGE_SIZE);

  const summary = useMemo(() => {
    const active = filteredSales.filter((s) => s.status !== 'cancelada');
    const billed = active.reduce((sum, s) => sum + s.finalAmount, 0);
    const collected = active.reduce((sum, s) => sum + s.paidAmount, 0);
    const pending = active.reduce((sum, s) => sum + salePendingAmount(s), 0);
    const collectionPct = billed > 0 ? Math.min(100, Math.round((collected / billed) * 100)) : 0;
    const avgTicket = active.length > 0 ? billed / active.length : 0;
    return {
      billed,
      collected,
      pending,
      count: active.length,
      collectionPct,
      avgTicket,
    };
  }, [filteredSales]);

  const advancedFilterCount =
    (sellerFilter ? 1 : 0) + (channelFilter ? 1 : 0) + (fromDate ? 1 : 0) + (toDate ? 1 : 0);

  const hasAnyFilter = advancedFilterCount > 0 || Boolean(statusFilter) || Boolean(search.trim());

  const clearAllFilters = () => {
    setSearch('');
    setStatusFilter('');
    setSellerFilter('');
    setChannelFilter('');
    setFromDate('');
    setToDate('');
  };

  const exportFiltered = () => {
    const rows = filteredSales.map((s) => {
      const contact = contactById.get(s.contactId);
      const seller = s.ownerMemberId ? memberById.get(s.ownerMemberId) : null;
      return {
        'Nº Venda': s.saleNumber,
        Data: formatDatePT(s.saleDate),
        Cliente: contact?.fullName ?? '',
        Vendedor: seller?.fullName ?? '',
        Origem: s.referredByContactId
          ? contactById.get(s.referredByContactId)?.fullName ?? 'Parceiro'
          : 'Directa',
        Estado: SALE_STATUS_LABELS[s.status] ?? s.status,
        Total: s.finalAmount,
        Pago: s.paidAmount,
        'Em dívida': salePendingAmount(s),
        Moeda: s.currency,
        Notas: s.notes,
      };
    });
    exportRowsToExcel(`vendas-${today}.xlsx`, 'Vendas', rows);
  };

  if (!dataset) return null;

  const paymentsOf = (saleId: string) => payments.filter((p) => p.saleId === saleId);

  const detailSale = detailSaleId ? sales.find((s) => s.id === detailSaleId) ?? null : null;

  const documentFor = (sale: Sale) => {
    const contact = contactById.get(sale.contactId);
    const referrer = sale.referredByContactId ? contactById.get(sale.referredByContactId) : null;
    const seller = sale.ownerMemberId ? memberById.get(sale.ownerMemberId) : null;
    return (
      <SaleDocument
        sale={sale}
        clientName={contact?.fullName ?? 'Cliente'}
        sellerName={seller?.fullName}
        referrerName={referrer?.fullName}
        payments={paymentsOf(sale.id)}
        canManage={canManage}
        editable={canManage && sale.status !== 'cancelada' && sale.paidAmount === 0}
        isConfirmingCancel={confirmCancelId === sale.id}
        onPay={() => setPaymentSale(sale)}
        onEdit={() => onEditSale(sale)}
        onRequestCancel={() => setConfirmCancelId(sale.id)}
        onKeepSale={() => setConfirmCancelId(null)}
        onConfirmCancel={() => {
          void updateSale(sale.id, { status: 'cancelada' });
          setConfirmCancelId(null);
        }}
        onDeletePayment={(id) => void deletePayment(id)}
      />
    );
  };

  return (
    <div className="space-y-4">
      {/* Barra principal: pesquisa + filtros avançados + acções */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[220px] flex-1 max-w-md">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Pesquisar nº da venda, cliente ou vendedor..."
          />
        </div>

        <button
          type="button"
          onClick={() => setFiltersOpen((v) => !v)}
          aria-expanded={filtersOpen}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            filtersOpen || advancedFilterCount > 0
              ? 'border-[#111827] bg-[#F9FAFB] text-[#111827]'
              : 'border-[#ECEEF2] bg-white text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#111827]'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filtros
          {advancedFilterCount > 0 && (
            <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#111827] px-1 text-[10px] font-bold text-white tabular-nums">
              {advancedFilterCount}
            </span>
          )}
        </button>

        {/* Selector de vista */}
        <div className="group relative">
          <button
            type="button"
            aria-haspopup="menu"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#ECEEF2] bg-white px-3 py-2 text-xs font-semibold text-[#4B5563] transition-colors hover:bg-[#F9FAFB] hover:text-[#111827] whitespace-nowrap"
          >
            {VIEW_OPTIONS.find((v) => v.id === viewMode)?.icon}
            {VIEW_OPTIONS.find((v) => v.id === viewMode)?.label}
            <ChevronDown className="h-3.5 w-3.5 text-[#9CA3AF] transition-transform group-hover:rotate-180" />
          </button>
          <div className="invisible absolute left-0 top-full z-30 mt-1 w-48 rounded-xl border border-[#ECEEF2] bg-white p-1 opacity-0 shadow-[0_8px_24px_rgba(16,24,40,0.10)] transition-all group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
            {VIEW_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setViewMode(option.id)}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                  viewMode === option.id ? 'bg-[#F3F4F6] text-[#111827]' : 'text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#111827]'
                }`}
              >
                <span className="text-[#9CA3AF]">{option.icon}</span>
                <span className="flex-1">{option.label}</span>
                {viewMode === option.id && <Check className="h-3.5 w-3.5 text-[#111827]" />}
              </button>
            ))}
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={exportFiltered}
            disabled={filteredSales.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#ECEEF2] bg-white px-3.5 py-2 text-xs font-semibold text-[#374151] transition-colors hover:bg-[#F9FAFB] hover:text-[#111827] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar
          </button>
          {canManage && (
            <button
              type="button"
              onClick={onNewSale}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#111827] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1F2937] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Registar venda
            </button>
          )}
        </div>
      </div>

      {/* Painel expansível de filtros avançados */}
      {filtersOpen && (
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#ECEEF2] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.03)] sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="sales-filter-seller" className="mb-1 block text-[11px] font-semibold text-[#6B7280]">
              Vendedor
            </label>
            <select
              id="sales-filter-seller"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#111827] focus:outline-none"
              value={sellerFilter}
              onChange={(e) => setSellerFilter(e.target.value)}
            >
              <option value="">Todos os vendedores</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sales-filter-channel" className="mb-1 block text-[11px] font-semibold text-[#6B7280]">
              Origem / canal
            </label>
            <select
              id="sales-filter-channel"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#111827] focus:outline-none"
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
            >
              <option value="">Todos os canais</option>
              <option value="directa">Venda directa</option>
              <option value="parceiro">Parceiro indicado</option>
            </select>
          </div>
          <div>
            <label htmlFor="sales-filter-from" className="mb-1 block text-[11px] font-semibold text-[#6B7280]">
              Data inicial
            </label>
            <input
              id="sales-filter-from"
              type="date"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#111827] focus:outline-none"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="sales-filter-to" className="mb-1 block text-[11px] font-semibold text-[#6B7280]">
              Data final
            </label>
            <input
              id="sales-filter-to"
              type="date"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#111827] focus:outline-none"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* KPIs — mesmo padrão dos cartões do sistema */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(
          [
            {
              label: 'Vendas activas',
              icon: <Receipt className="h-4 w-4" />,
              value: String(summary.count),
              pill: 'no filtro actual',
              pillClass: 'bg-[#F3F4F6] text-[#5E6C84]',
              sub: `ticket médio ${formatCurrency(summary.avgTicket, currency)}`,
            },
            {
              label: 'Total facturado',
              icon: <TrendingUp className="h-4 w-4" />,
              value: formatCurrency(summary.billed, currency),
              pill: `${summary.count} vendas`,
              pillClass: 'bg-[#F3F4F6] text-[#5E6C84]',
              sub: 'soma das vendas activas',
            },
            {
              label: 'Recebido',
              icon: <CheckCircle2 className="h-4 w-4" />,
              value: formatCurrency(summary.collected, currency),
              pill: `${summary.collectionPct}%`,
              pillClass: 'bg-[#E6F7EE] text-[#0F7A43]',
              sub: 'dos valores facturados',
            },
            {
              label: 'Em dívida',
              icon: <Clock className="h-4 w-4" />,
              value: formatCurrency(summary.pending, currency),
              pill: summary.pending > 0 ? 'por cobrar' : 'em dia',
              pillClass: summary.pending > 0 ? 'bg-[#FFF1E8] text-[#C2410C]' : 'bg-[#E6F7EE] text-[#0F7A43]',
              sub: 'saldo por liquidar',
            },
          ] as const
        ).map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-[#E8EBEF] bg-white p-4">
            <span className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF1E8] text-[#F96326]">{kpi.icon}</span>
              <span className="truncate text-xs font-semibold text-[#5E6C84]">{kpi.label}</span>
            </span>
            <span className="mt-2.5 block truncate text-[22px] font-bold leading-tight tabular-nums text-[#172B4D]">
              {kpi.value}
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${kpi.pillClass}`}>
                {kpi.pill}
              </span>
              <span className="text-[11px] text-[#8993A4]">{kpi.sub}</span>
            </span>
          </div>
        ))}
      </div>

      {/* Chips de estado com contadores */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por estado">
          {(
            [
              { id: '', label: 'Todas', count: statusCounts.all },
              { id: 'pago', label: 'Pagas', count: statusCounts.pago },
              { id: 'parcial', label: 'Parciais', count: statusCounts.parcial },
              { id: 'pendente', label: 'Pendentes', count: statusCounts.pendente },
              { id: 'cancelada', label: 'Canceladas', count: statusCounts.cancelada },
            ] as const
          ).map((chip) => {
            const active = statusFilter === chip.id;
            return (
              <button
                key={chip.id || 'all'}
                type="button"
                onClick={() => setStatusFilter(chip.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'border-[#111827] bg-[#111827] text-white'
                    : 'border-[#ECEEF2] bg-white text-[#4B5563] hover:border-[#D1D5DB] hover:text-[#111827]'
                }`}
              >
                <span>{chip.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-[#F3F4F6] text-[#6B7280]'
                  }`}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-[11.5px] text-[#9CA3AF]">
          {hasAnyFilter && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 font-semibold text-[#EA580C] hover:underline"
            >
              <X className="h-3 w-3" />
              Limpar filtros
            </button>
          )}
          <span className="tabular-nums">
            <strong className="font-semibold text-[#374151]">{filteredSales.length}</strong> registo(s)
          </span>
        </div>
      </div>

      {/* Lista de vendas */}
      {filteredSales.length === 0 ? (
        <EmptyState
          title="Nenhuma venda encontrada"
          description="Ajuste os filtros aplicados ou registe uma nova venda comercial."
          actionLabel={canManage ? 'Registar Primeira Venda' : undefined}
          onAction={canManage ? onNewSale : undefined}
        />
      ) : viewMode === 'tabela' ? (
        <SaleTableView
          sales={visibleSales}
          contactById={contactById}
          memberById={memberById}
          currency={currency}
          canManage={canManage}
          onOpenDetail={(sale) => setDetailSaleId(sale.id)}
          onPay={(sale) => setPaymentSale(sale)}
        />
      ) : viewMode === 'quadro' ? (
        <SalesBoardView
          sales={visibleSales}
          contactById={contactById}
          memberById={memberById}
          currency={currency}
          canManage={canManage}
          onOpenDetail={(sale) => setDetailSaleId(sale.id)}
          onPay={(sale) => setPaymentSale(sale)}
        />
      ) : viewMode === 'clientes' ? (
        <SalesByClientView
          sales={visibleSales}
          contactById={contactById}
          memberById={memberById}
          currency={currency}
          onOpenDetail={(sale) => setDetailSaleId(sale.id)}
        />
      ) : (
        <div className="space-y-2.5">
          {visibleSales.map((sale) => {
            const contact = contactById.get(sale.contactId);
            const referrer = sale.referredByContactId
              ? contactById.get(sale.referredByContactId)
              : null;
            const seller = sale.ownerMemberId ? memberById.get(sale.ownerMemberId) : null;
            const pending = salePendingAmount(sale);
            const open = openId === sale.id;
            const clientName = contact?.fullName ?? 'Cliente';
            const initials = getInitials(clientName);
            const paidPct =
              sale.finalAmount > 0 ? Math.min(100, Math.round((sale.paidAmount / sale.finalAmount) * 100)) : 0;
            const firstItem = sale.items[0]?.description;

            return (
              <article
                key={sale.id}
                className={`overflow-hidden rounded-2xl border bg-white transition-all ${
                  open
                    ? 'border-[#D1D5DB] shadow-[0_4px_16px_rgba(16,24,40,0.06)]'
                    : 'border-[#ECEEF2] shadow-[0_1px_2px_rgba(16,24,40,0.03)] hover:border-[#D5DAE2] hover:shadow-[0_2px_8px_rgba(16,24,40,0.05)]'
                }`}
              >
                {/* Linha principal limpa — sem rodapé fantasma vazio */}
                <div className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:flex-nowrap sm:gap-4 sm:px-5">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmCancelId(null);
                      setOpenId(open ? null : sale.id);
                    }}
                    aria-expanded={open}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                  >
                    {/* Avatar com indicador de estado */}
                    <span className="relative shrink-0">
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold ${
                          sale.status === 'cancelada'
                            ? 'bg-[#F3F4F6] text-[#9CA3AF]'
                            : AVATAR_COLORS[sale.contactId.length % AVATAR_COLORS.length]
                        }`}
                      >
                        {initials}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white ${STATUS_DOT_STYLES[sale.status]}`}
                      />
                    </span>

                    {/* Identificação */}
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span
                          className={`truncate text-[13.5px] font-bold ${
                            sale.status === 'cancelada' ? 'text-[#6B7280] line-through' : 'text-[#111827]'
                          }`}
                        >
                          {clientName}
                        </span>
                        <span className="rounded-md bg-[#F3F4F6] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#6B7280] tabular-nums">
                          {sale.saleNumber}
                        </span>
                        {referrer && (
                          <span className="rounded-full bg-[#FFF1EB] px-2 py-0.5 text-[10px] font-semibold text-[#C2410C]">
                            via {referrer.fullName}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block truncate text-[11.5px] text-[#6B7280]">
                        {formatDatePT(sale.saleDate)}
                        {seller ? ` · ${seller.fullName}` : ''}
                        {firstItem
                          ? ` · ${firstItem}${sale.items.length > 1 ? ` +${sale.items.length - 1}` : ''}`
                          : ''}
                      </span>
                    </span>
                  </button>

                  {/* Progresso compacto + Estado (desktop) */}
                  <div className="hidden shrink-0 items-center gap-3 md:flex">
                    {sale.status !== 'cancelada' && (
                      <div className="w-24">
                        <div className="mb-1 flex items-center justify-between text-[10px] font-medium text-[#9CA3AF] tabular-nums">
                          <span>Pago</span>
                          <span className="font-semibold text-[#374151]">{paidPct}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEF1F5]">
                          <div
                            className={`h-full rounded-full transition-all ${
                              sale.status === 'pago' ? 'bg-[#0F9D58]' : 'bg-[#F96326]'
                            }`}
                            style={{ width: `${paidPct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <span
                      className={`inline-flex min-w-[78px] justify-center rounded-full px-2.5 py-1 text-[10.5px] font-bold ${STATUS_BADGE_STYLES[sale.status]}`}
                    >
                      {SALE_STATUS_LABELS[sale.status] ?? sale.status}
                    </span>
                  </div>

                  {/* Valor total + acção rápida inline + chevron */}
                  <div className="flex shrink-0 items-center gap-2.5">
                    <div className="text-right">
                      <p
                        className={`text-[13.5px] font-bold tabular-nums ${
                          sale.status === 'cancelada' ? 'text-[#9CA3AF] line-through' : 'text-[#111827]'
                        }`}
                      >
                        {formatCurrency(sale.finalAmount, sale.currency)}
                      </p>
                      <p
                        className={`text-[10.5px] tabular-nums ${
                          sale.status === 'cancelada'
                            ? 'text-[#9CA3AF]'
                            : pending > 0
                              ? 'font-medium text-[#EA580C]'
                              : 'text-[#0F7A43]'
                        }`}
                      >
                        {sale.status === 'cancelada'
                          ? 'cancelada'
                          : pending > 0
                            ? `falta ${formatCurrency(pending, sale.currency)}`
                            : 'liquidada'}
                      </p>
                    </div>

                    {pending > 0 && canManage && sale.status !== 'cancelada' && (
                      <button
                        type="button"
                        onClick={() => setPaymentSale(sale)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#E6F7EE] px-2.5 py-1.5 text-[11px] font-semibold text-[#0F7A43] transition-colors hover:bg-[#CCF0DC] whitespace-nowrap"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Receber</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setConfirmCancelId(null);
                        setOpenId(open ? null : sale.id);
                      }}
                      aria-label={open ? `Recolher ${sale.saleNumber}` : `Expandir ${sale.saleNumber}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9CA3AF] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827]"
                    >
                      <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Detalhe expandido estilo factura moderna */}
                {open && (
                  <div className="border-t border-[#ECEEF2] bg-[#F8F9FB] p-4 sm:p-5">
                    {documentFor(sale)}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {!showAll && filteredSales.length > PAGE_SIZE && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="rounded-xl border border-[#ECEEF2] bg-white px-4 py-2 text-xs font-semibold text-[#374151] shadow-xs transition-colors hover:bg-[#F9FAFB] hover:text-[#111827]"
          >
            Mostrar mais ({filteredSales.length - PAGE_SIZE} restantes)
          </button>
        </div>
      )}

      {/* Modal de detalhe (usado pelas vistas tabela/quadro/clientes) */}
      <Modal
        open={Boolean(detailSale)}
        onClose={() => setDetailSaleId(null)}
        title={detailSale ? `Venda ${detailSale.saleNumber}` : 'Venda'}
        wide
      >
        {detailSale && documentFor(detailSale)}
      </Modal>

      <PaymentModal sale={paymentSale} open={Boolean(paymentSale)} onClose={() => setPaymentSale(null)} />
    </div>
  );
}

/* Detalhe da venda em formato de documento comercial moderno */
function SaleDocument({
  sale,
  clientName,
  sellerName,
  referrerName,
  payments,
  canManage,
  editable,
  isConfirmingCancel,
  onPay,
  onEdit,
  onRequestCancel,
  onKeepSale,
  onConfirmCancel,
  onDeletePayment,
}: {
  sale: Sale;
  clientName: string;
  sellerName?: string;
  referrerName?: string;
  payments: Payment[];
  canManage: boolean;
  editable: boolean;
  isConfirmingCancel: boolean;
  onPay: () => void;
  onEdit: () => void;
  onRequestCancel: () => void;
  onKeepSale: () => void;
  onConfirmCancel: () => void;
  onDeletePayment: (id: string) => void;
}) {
  const pending = salePendingAmount(sale);
  const paidPct = sale.finalAmount > 0 ? Math.min(100, Math.round((sale.paidAmount / sale.finalAmount) * 100)) : 0;

  return (
    <div className="overflow-hidden rounded-xl border border-[#ECEEF2] bg-white shadow-[0_1px_4px_rgba(16,24,40,0.04)]">
      {/* Cabeçalho do documento + barra de acções */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEEF2] px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#FFF1EB] px-2 py-0.5 text-[11px] font-bold tracking-wide text-[#EA580C] tabular-nums">
              {sale.saleNumber}
            </span>
            <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${STATUS_BADGE_STYLES[sale.status]}`}>
              {SALE_STATUS_LABELS[sale.status] ?? sale.status}
            </span>
            <span className="text-xs text-[#9CA3AF]">{formatDatePT(sale.saleDate)}</span>
          </div>
          <p className="mt-1 text-sm font-bold text-[#111827]">{clientName}</p>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            {sellerName ? `Vendedor: ${sellerName}` : 'Sem vendedor atribuído'}
            {referrerName ? ` · Indicação: ${referrerName}` : ' · Venda directa'}
          </p>
          {sale.notes && (
            <p className="mt-1.5 rounded-lg bg-[#F8F9FB] px-2.5 py-1.5 text-xs text-[#4B5563]">
              {sale.notes}
            </p>
          )}
        </div>

        {/* Acções contextuais */}
        <div className="flex flex-wrap items-center gap-2">
          {canManage && pending > 0 && sale.status !== 'cancelada' && (
            <button
              type="button"
              onClick={onPay}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#111827] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1F2937]"
            >
              <CreditCard className="h-3.5 w-3.5" />
              Registar pagamento
            </button>
          )}
          {editable && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#374151] transition-colors hover:bg-[#F9FAFB]"
            >
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </button>
          )}
          {editable && (
            isConfirmingCancel ? (
              <div className="flex items-center gap-1.5 rounded-lg bg-[#FEF2F2] px-2 py-1 ring-1 ring-[#FECACA]">
                <button
                  type="button"
                  onClick={onConfirmCancel}
                  className="rounded-md bg-[#DC2626] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#B91C1C]"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  onClick={onKeepSale}
                  className="rounded-md px-2 py-1 text-[11px] font-semibold text-[#6B7280] hover:bg-white"
                >
                  Manter
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onRequestCancel}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#6B7280] transition-colors hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Cancelar
              </button>
            )
          )}
          {sale.status !== 'cancelada' && sale.paidAmount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#F3F4F6] px-2.5 py-1.5 text-[11px] font-medium text-[#6B7280]">
              <Lock className="h-3 w-3" />
              Com pagamentos
            </span>
          )}
        </div>
      </div>

      {/* Corpo: Itens + Resumo financeiro */}
      <div className="grid grid-cols-1 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="flex items-center justify-between border-b border-[#F1F3F6] px-5 py-2.5 text-[10.5px] font-bold uppercase tracking-wider text-[#9CA3AF]">
            <span>Itens da venda</span>
            <span>Subtotal</span>
          </div>
          {sale.items.length === 0 ? (
            <p className="px-5 py-4 text-xs text-[#9CA3AF]">Venda directa sem itens detalhados.</p>
          ) : (
            <div className="divide-y divide-[#F6F7F9]">
              {sale.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-[#111827]">{item.description}</p>
                    <p className="mt-0.5 text-[11px] text-[#9CA3AF] tabular-nums">
                      {item.quantity} × {formatCurrency(item.unitPrice, sale.currency)}
                    </p>
                  </div>
                  <span className="shrink-0 font-bold text-[#111827] tabular-nums">
                    {formatCurrency(item.totalPrice, sale.currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-[#ECEEF2] bg-[#FAFBFC] lg:col-span-2 lg:border-l lg:border-t-0">
          <div className="border-b border-[#F1F3F6] px-5 py-2.5 text-[10.5px] font-bold uppercase tracking-wider text-[#9CA3AF]">
            Resumo financeiro
          </div>
          <div className="space-y-2 px-5 py-4 text-xs">
            <div className="flex justify-between text-[#6B7280]">
              <span>Valor bruto</span>
              <span className="font-medium tabular-nums">{formatCurrency(sale.grossAmount, sale.currency)}</span>
            </div>
            {sale.discountAmount > 0 && (
              <div className="flex justify-between text-[#6B7280]">
                <span>Desconto</span>
                <span className="font-semibold text-[#DC2626] tabular-nums">
                  −{formatCurrency(sale.discountAmount, sale.currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-[#E5E7EB] pt-2 text-sm font-bold text-[#111827]">
              <span>Total</span>
              <span className="tabular-nums">{formatCurrency(sale.finalAmount, sale.currency)}</span>
            </div>
            <div className="flex justify-between font-medium text-[#0F7A43]">
              <span>Total pago</span>
              <span className="font-bold tabular-nums">{formatCurrency(sale.paidAmount, sale.currency)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold">
              <span className={pending > 0 ? 'text-[#EA580C]' : 'text-[#6B7280]'}>Em dívida</span>
              <span className={`tabular-nums ${pending > 0 ? 'text-[#EA580C]' : 'text-[#6B7280]'}`}>
                {formatCurrency(pending, sale.currency)}
              </span>
            </div>

            {sale.status !== 'cancelada' && (
              <div className="pt-2">
                <div className="mb-1 flex justify-between text-[10.5px] text-[#6B7280] tabular-nums">
                  <span>Progresso de cobrança</span>
                  <span className="font-bold text-[#111827]">{paidPct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                  <div
                    className={`h-full rounded-full transition-all ${sale.status === 'pago' ? 'bg-[#0F9D58]' : 'bg-[#F96326]'}`}
                    style={{ width: `${paidPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Histórico de pagamentos */}
      <div className="border-t border-[#ECEEF2]">
        <div className="flex items-center justify-between px-5 py-2.5">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#9CA3AF]">
            Histórico de pagamentos ({payments.length})
          </p>
        </div>
        {payments.length === 0 ? (
          <p className="px-5 pb-4 text-xs text-[#9CA3AF]">Nenhum pagamento registado para esta venda.</p>
        ) : (
          <div className="divide-y divide-[#F6F7F9] border-t border-[#F1F3F6]">
            {payments.map((pay) => (
              <div key={pay.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-xs">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-semibold text-[#111827]">
                    {PAYMENT_METHOD_LABELS[pay.method] ?? pay.method}
                  </span>
                  <span className="text-[#6B7280]">{formatDatePT(pay.paymentDate)}</span>
                  {pay.reference && (
                    <span className="text-[11px] text-[#9CA3AF]">Ref: {pay.reference}</span>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-bold text-[#0F7A43] tabular-nums">
                    {formatCurrency(pay.amount, sale.currency)}
                  </span>
                  {canManage && sale.status !== 'cancelada' && (
                    <button
                      type="button"
                      aria-label="Remover pagamento"
                      title="Remover pagamento"
                      onClick={() => onDeletePayment(pay.id)}
                      className="rounded-lg p-1 text-[#9CA3AF] transition-colors hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Vistas alternativas                                                  */
/* ------------------------------------------------------------------ */

interface SalesViewProps {
  sales: Sale[];
  contactById: Map<string, Contact>;
  memberById: Map<string, WorkspaceMember>;
  currency: string;
  onOpenDetail: (sale: Sale) => void;
}

const TH_CLASS = 'px-3 py-2.5 text-left text-[10.5px] font-bold uppercase tracking-wide text-[#9CA3AF]';
const TH_RIGHT = `${TH_CLASS} text-right`;

function StatusPill({ status }: { status: Sale['status'] }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE_STYLES[status]}`}>
      {SALE_STATUS_LABELS[status] ?? status}
    </span>
  );
}

function SaleTableView({
  sales,
  contactById,
  memberById,
  currency,
  canManage,
  onOpenDetail,
  onPay,
}: SalesViewProps & { canManage: boolean; onPay: (sale: Sale) => void }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#ECEEF2] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.03)]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-[13px]">
          <thead className="border-b border-[#F1F3F6] bg-[#F9FAFB]">
            <tr>
              <th className={TH_CLASS}>Venda</th>
              <th className={TH_CLASS}>Cliente</th>
              <th className={TH_CLASS}>Vendedor / Origem</th>
              <th className={TH_RIGHT}>Total</th>
              <th className={TH_RIGHT}>Pago</th>
              <th className={TH_RIGHT}>Em dívida</th>
              <th className={TH_CLASS}>Estado</th>
              <th className="w-10 px-2 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F6F7F9]">
            {sales.map((sale) => {
              const contact = contactById.get(sale.contactId);
              const referrer = sale.referredByContactId ? contactById.get(sale.referredByContactId) : null;
              const seller = sale.ownerMemberId ? memberById.get(sale.ownerMemberId) : null;
              const pending = salePendingAmount(sale);
              return (
                <tr
                  key={sale.id}
                  onClick={() => onOpenDetail(sale)}
                  className="cursor-pointer transition-colors hover:bg-[#F9FAFB]"
                >
                  <td className="px-3 py-2.5">
                    <p className="font-mono-num font-bold text-[#111827]">{sale.saleNumber}</p>
                    <p className="text-[11px] text-[#9CA3AF]">{formatDatePT(sale.saleDate)}</p>
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-[#1F2937]">{contact?.fullName ?? 'Cliente'}</td>
                  <td className="px-3 py-2.5 text-xs text-[#6B7280]">
                    {seller?.fullName ?? '—'}
                    {referrer && <span className="block text-[10px] font-semibold text-[#C2410C]">via {referrer.fullName}</span>}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num font-bold tabular-nums text-[#111827]">
                    {formatCurrency(sale.finalAmount, currency)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num tabular-nums text-[#0F7A43]">
                    {formatCurrency(sale.paidAmount, currency)}
                  </td>
                  <td className={`px-3 py-2.5 text-right font-mono-num font-bold tabular-nums ${pending > 0 ? 'text-[#EA580C]' : 'text-[#D1D5DB]'}`}>
                    {formatCurrency(pending, currency)}
                  </td>
                  <td className="px-3 py-2.5"><StatusPill status={sale.status} /></td>
                  <td className="px-2 py-2.5 text-right">
                    {pending > 0 && canManage && sale.status !== 'cancelada' && (
                      <button
                        type="button"
                        title="Registar pagamento"
                        onClick={(e) => { e.stopPropagation(); onPay(sale); }}
                        className="rounded-lg p-1.5 text-[#9CA3AF] transition-colors hover:bg-[#E6F7EE] hover:text-[#0F7A43]"
                      >
                        <CreditCard className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const BOARD_COLUMNS: Array<{ id: Sale['status']; label: string; dot: string }> = [
  { id: 'pendente', label: 'Pendente', dot: 'bg-[#F59E0B]' },
  { id: 'parcial', label: 'Parcial', dot: 'bg-[#3B82F6]' },
  { id: 'pago', label: 'Pago', dot: 'bg-[#0F9D58]' },
  { id: 'cancelada', label: 'Cancelada', dot: 'bg-[#9CA3AF]' },
];

function SalesBoardView({
  sales,
  contactById,
  memberById,
  currency,
  canManage,
  onOpenDetail,
  onPay,
}: SalesViewProps & { canManage: boolean; onPay: (sale: Sale) => void }) {
  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {BOARD_COLUMNS.map((col) => {
        const colSales = sales.filter((s) => s.status === col.id);
        const colTotal = colSales.reduce((sum, s) => sum + s.finalAmount, 0);
        return (
          <section key={col.id} className="flex w-64 shrink-0 flex-col rounded-2xl border border-[#ECEEF2] bg-[#F9FAFB]">
            <header className="flex items-center justify-between px-3.5 py-3">
              <span className="flex items-center gap-2 text-xs font-bold text-[#111827]">
                <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                {col.label}
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-bold tabular-nums text-[#6B7280] shadow-xs">
                {colSales.length}
              </span>
            </header>
            <div className="flex-1 space-y-2 overflow-y-auto px-2.5 pb-3" style={{ maxHeight: 560 }}>
              {colSales.length === 0 && (
                <p className="px-2 py-6 text-center text-[11px] text-[#C4CAD4]">Sem vendas</p>
              )}
              {colSales.map((sale) => {
                const contact = contactById.get(sale.contactId);
                const seller = sale.ownerMemberId ? memberById.get(sale.ownerMemberId) : null;
                const pending = salePendingAmount(sale);
                return (
                  <button
                    key={sale.id}
                    type="button"
                    onClick={() => onOpenDetail(sale)}
                    className="block w-full rounded-xl border border-[#ECEEF2] bg-white p-3 text-left shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-shadow hover:shadow-[0_2px_8px_rgba(16,24,40,0.07)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className={`truncate text-[13px] font-bold ${sale.status === 'cancelada' ? 'text-[#9CA3AF] line-through' : 'text-[#111827]'}`}>
                          {contact?.fullName ?? 'Cliente'}
                        </p>
                        <p className="mt-0.5 truncate text-[10.5px] text-[#9CA3AF]">
                          {sale.saleNumber} · {formatDatePT(sale.saleDate)}
                        </p>
                      </div>
                      <p className="shrink-0 font-mono-num text-[13px] font-bold tabular-nums text-[#111827]">
                        {formatCurrency(sale.finalAmount, currency)}
                      </p>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="truncate text-[10.5px] text-[#6B7280]">{seller?.fullName ?? 'Sem vendedor'}</span>
                      {pending > 0 && col.id !== 'cancelada' ? (
                        <span className="shrink-0 rounded-full bg-[#FFF1EB] px-2 py-0.5 text-[10px] font-bold text-[#EA580C] tabular-nums">
                          falta {formatCurrency(pending, currency)}
                        </span>
                      ) : col.id === 'pago' ? (
                        <span className="shrink-0 rounded-full bg-[#E6F7EE] px-2 py-0.5 text-[10px] font-bold text-[#0F7A43]">
                          liquidada
                        </span>
                      ) : null}
                    </div>
                    {pending > 0 && canManage && col.id !== 'cancelada' && (
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => { e.stopPropagation(); onPay(sale); }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); onPay(sale); } }}
                        className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#E6F7EE] px-2.5 py-1 text-[10.5px] font-semibold text-[#0F7A43] hover:bg-[#CCF0DC]"
                      >
                        <CreditCard className="h-3 w-3" /> Receber
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <footer className="border-t border-[#ECEEF2] px-3.5 py-2 text-right text-[10.5px] font-semibold tabular-nums text-[#9CA3AF]">
              {formatCurrency(colTotal, currency)}
            </footer>
          </section>
        );
      })}
    </div>
  );
}

function SalesByClientView({
  sales,
  contactById,
  memberById,
  currency,
  onOpenDetail,
}: SalesViewProps) {
  const [openClientId, setOpenClientId] = useState<string | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, { contact?: Contact; sales: Sale[]; billed: number; pending: number }>();
    for (const sale of sales) {
      const entry = map.get(sale.contactId) ?? { contact: contactById.get(sale.contactId), sales: [], billed: 0, pending: 0 };
      entry.sales.push(sale);
      if (sale.status !== 'cancelada') {
        entry.billed += sale.finalAmount;
        entry.pending += salePendingAmount(sale);
      }
      map.set(sale.contactId, entry);
    }
    return [...map.entries()]
      .map(([contactId, g]) => ({ contactId, ...g, sales: [...g.sales].sort((a, b) => b.saleDate.localeCompare(a.saleDate)) }))
      .sort((a, b) => b.billed - a.billed);
  }, [sales, contactById]);

  return (
    <div className="space-y-2.5">
      {groups.map((group) => {
        const open = openClientId === group.contactId;
        const name = group.contact?.fullName ?? 'Cliente';
        const initials = getInitials(name);
        return (
          <div key={group.contactId} className="overflow-hidden rounded-2xl border border-[#ECEEF2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
            <button
              type="button"
              onClick={() => setOpenClientId(open ? null : group.contactId)}
              className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left sm:px-5"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8EFFF] text-xs font-bold text-[#2B509E]">
                {initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-bold text-[#111827]">{name}</span>
                <span className="mt-0.5 block text-[11.5px] text-[#6B7280]">
                  {group.sales.length} {group.sales.length === 1 ? 'venda' : 'vendas'}
                  {group.contact?.phone ? ` · ${group.contact.phone}` : ''}
                </span>
              </span>
              <span className="hidden shrink-0 text-right sm:block">
                <span className="block font-mono-num text-[13.5px] font-bold tabular-nums text-[#111827]">
                  {formatCurrency(group.billed, currency)}
                </span>
                <span className={`block text-[10.5px] tabular-nums ${group.pending > 0 ? 'font-medium text-[#EA580C]' : 'text-[#0F7A43]'}`}>
                  {group.pending > 0 ? `deve ${formatCurrency(group.pending, currency)}` : 'em dia'}
                </span>
              </span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-[#9CA3AF] transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
              <div className="border-t border-[#F1F3F6]">
                {group.sales.map((sale) => {
                  const seller = sale.ownerMemberId ? memberById.get(sale.ownerMemberId) : null;
                  const pending = salePendingAmount(sale);
                  return (
                    <button
                      key={sale.id}
                      type="button"
                      onClick={() => onOpenDetail(sale)}
                      className="flex w-full items-center gap-3 border-b border-[#F6F7F9] px-4 py-2.5 text-left transition-colors last:border-b-0 hover:bg-[#F9FAFB] sm:px-5"
                    >
                      <span className="w-24 shrink-0">
                        <span className="block font-mono-num text-[11px] font-bold text-[#111827]">{sale.saleNumber}</span>
                        <span className="block text-[10px] text-[#9CA3AF]">{formatDatePT(sale.saleDate)}</span>
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[11.5px] text-[#6B7280]">
                        {sale.items[0]?.description ?? 'Venda'}{sale.items.length > 1 ? ` +${sale.items.length - 1}` : ''}
                        {seller ? ` · ${seller.fullName}` : ''}
                      </span>
                      <StatusPill status={sale.status} />
                      <span className="w-24 shrink-0 text-right">
                        <span className="block font-mono-num text-[12px] font-bold tabular-nums text-[#111827]">
                          {formatCurrency(sale.finalAmount, currency)}
                        </span>
                        {pending > 0 && sale.status !== 'cancelada' && (
                          <span className="block text-[10px] tabular-nums text-[#EA580C]">falta {formatCurrency(pending, currency)}</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
