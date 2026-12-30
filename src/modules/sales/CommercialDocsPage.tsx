import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, LayoutDashboard, HandCoins, Handshake, Receipt, Users, type LucideIcon } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { PageHeader } from '../../components/ui/Primitives';
import { SaleFormModal } from './SaleFormModal';
import { SalesOverview } from './SalesOverview';
import { SalesList } from './SalesList';
import { CollectionsPanel } from './CollectionsPanel';
import { CommissionsPanel } from './CommissionsPanel';
import { WithdrawalsPanel } from './WithdrawalsPanel';
import { TeamPanel } from './TeamPanel';
import { SALES_PERIODS, type SalesPeriod } from './salesUtils';
import type { Sale } from '../../types/crm';

type SalesTab = 'visao' | 'vendas' | 'cobrancas' | 'comissoes' | 'saques' | 'equipa';

const TABS: Array<{ id: SalesTab; label: string; icon: LucideIcon }> = [
  { id: 'visao', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'vendas', label: 'Vendas', icon: Receipt },
  { id: 'cobrancas', label: 'Cobranças', icon: Handshake },
  { id: 'comissoes', label: 'Parceiros & Comissões', icon: Users },
  { id: 'saques', label: 'Saques de Comissão', icon: HandCoins },
  { id: 'equipa', label: 'Equipa', icon: Users },
];

function PeriodFilter({
  period,
  onPeriodChange,
  customFrom,
  onCustomFromChange,
  customTo,
  onCustomToChange,
}: {
  period: SalesPeriod;
  onPeriodChange: (p: SalesPeriod) => void;
  customFrom: string;
  onCustomFromChange: (v: string) => void;
  customTo: string;
  onCustomToChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const active = SALES_PERIODS.find((p) => p.id === period);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="group relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#4B5563] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827]"
        >
          {active?.label}
          <ChevronDown className={`h-3.5 w-3.5 text-[#9CA3AF] transition-transform ${open ? 'rotate-180' : 'group-hover:rotate-180'}`} />
        </button>
        <div
          className={`absolute right-0 top-full z-30 mt-1 w-52 rounded-xl border border-[#ECEEF2] bg-white p-1 shadow-[0_8px_24px_rgba(16,24,40,0.10)] transition-all ${
            open
              ? 'visible opacity-100'
              : 'invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100'
          }`}
        >
          {SALES_PERIODS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                onPeriodChange(option.id);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                period === option.id ? 'bg-[#F3F4F6] text-[#111827]' : 'text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#111827]'
              }`}
            >
              <span className="flex-1">{option.label}</span>
              {period === option.id && <Check className="h-3.5 w-3.5 text-[#111827]" />}
            </button>
          ))}
        </div>
      </div>
      {period === 'personalizado' && (
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label="Data inicial"
            className="rounded-lg border border-[#ECEEF2] bg-white px-2 py-1.5 text-[11px] text-[#374151]"
            value={customFrom}
            onChange={(e) => onCustomFromChange(e.target.value)}
          />
          <span className="text-[11px] text-[#9CA3AF]">até</span>
          <input
            type="date"
            aria-label="Data final"
            className="rounded-lg border border-[#ECEEF2] bg-white px-2 py-1.5 text-[11px] text-[#374151]"
            value={customTo}
            onChange={(e) => onCustomToChange(e.target.value)}
          />
        </div>
      )}
    </div>
  );
}

export function CommercialDocsPage({ modeView }: { modeView: 'sales' }) {
  const { dataset, notificationTarget, clearNotificationTarget } = useCRM();
  const [tab, setTab] = useState<SalesTab>('visao');
  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [focusSaleNumber, setFocusSaleNumber] = useState<string | null>(null);
  const [period, setPeriod] = useState<SalesPeriod>('mes');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const sales = dataset?.sales ?? [];

  useEffect(() => {
    if (modeView !== 'sales' || notificationTarget?.module !== 'sales' || !notificationTarget.recordId) return;
    const sale = sales.find((item) => item.id === notificationTarget.recordId);
    if (!sale) return;
    setFocusSaleNumber(sale.saleNumber);
    setTab('vendas');
    clearNotificationTarget();
  }, [modeView, notificationTarget, sales, clearNotificationTarget]);

  if (!dataset) return null;

  const openNewSale = () => {
    setEditingSale(null);
    setSaleModalOpen(true);
  };

  const openEditSale = (sale: Sale) => {
    setEditingSale(sale);
    setSaleModalOpen(true);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Vendas"
        subtitle="Vendas directas e por parceiros: faturação, cobranças, comissões e desempenho da equipa."
      />

      {/* Abas + filtro de período (Visão Geral) */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#ECEEF2] bg-white p-1 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <div className="flex flex-wrap items-center gap-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  active ? 'bg-[#F3F4F6] text-[#111827]' : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
        {tab === 'visao' && (
          <div className="ml-auto">
            <PeriodFilter
              period={period}
              onPeriodChange={setPeriod}
              customFrom={customFrom}
              onCustomFromChange={setCustomFrom}
              customTo={customTo}
              onCustomToChange={setCustomTo}
            />
          </div>
        )}
      </div>

      {tab === 'visao' && <SalesOverview period={period} customFrom={customFrom} customTo={customTo} />}
      {tab === 'vendas' && <SalesList onNewSale={openNewSale} onEditSale={openEditSale} focusSaleNumber={focusSaleNumber} />}
      {tab === 'cobrancas' && <CollectionsPanel />}
      {tab === 'comissoes' && <CommissionsPanel />}
      {tab === 'saques' && <WithdrawalsPanel />}
      {tab === 'equipa' && <TeamPanel />}

      <SaleFormModal
        open={saleModalOpen}
        onClose={() => {
          setSaleModalOpen(false);
          setEditingSale(null);
        }}
        editing={editingSale}
      />
    </div>
  );
}
