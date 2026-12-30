import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  GitBranch,
  Handshake,
  Plus,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import {
  analyzePartnerNetwork,
  computePartnerPerformance,
  getWorkspacePartnerStatuses,
} from '../intelligence/engine';
import { formatCurrency, formatDatePT } from '../../lib/formatters';
import {
  EmptyState,
  FieldLabel,
  GhostButton,
  Modal,
  PageHeader,
  PrimaryButton,
  SearchInput,
  SecondaryButton,
  inputClassName,
} from '../../components/ui/Primitives';
import type { ReferralStageStatus } from '../../types/crm';
import type { PartnerJourneyStage } from '../../types/crm';
import { calculatePartnerCommissions, PARTNER_JOURNEY_STAGES, PARTNER_COMMISSION_RATE, isPartnerReadyForActivation } from './rules';
import { PartnerDetailsModal } from './PartnerDetailsModal';

type PartnerTab = 'network' | 'referrals' | 'intelligence';

const REFERRAL_STAGE_LABELS: Record<ReferralStageStatus, string> = {
  indicado: 'Cliente indicado',
  oportunidade: 'Oportunidade criada',
  em_negociacao: 'Venda em negociação',
  concretizada: 'Venda concretizada',
  perdida: 'Venda perdida',
};

const REFERRAL_STAGE_STYLES: Record<ReferralStageStatus, string> = {
  indicado: 'bg-[#F7F8FA] text-[#172B4D] border-[#CBD5E1]',
  oportunidade: 'bg-[#EFF6FF] text-[#1E3A8A] border-[#BFDBFE]',
  em_negociacao: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
  concretizada: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  perdida: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
};

export function PartnersPage() {
  const {
    dataset,
    can,
    setActiveModule,
    setSelectedContactId,
    activatePartner,
    createRelationship,
    updateRelationship,
    createReferral,
    updateReferral,
    deleteReferral,
    createTask,
    notify,
  } = useCRM();

  const [tab, setTab] = useState<PartnerTab>('network');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [referralStageFilter, setReferralStageFilter] = useState<string>('');

  const [addPartnerOpen, setAddPartnerOpen] = useState(false);
  const [partnerForm, setPartnerForm] = useState({
    contactId: '',
    relationshipType: 'parceiro',
    status: 'registado',
    source: 'Convite Directo',
    ownerMemberId: '',
    trainingCompleted: false,
    nextAction: '',
    notes: '',
  });

  const [referralModalOpen, setReferralModalOpen] = useState(false);
  const [referralForm, setReferralForm] = useState({
    partnerContactId: '',
    clientContactId: '',
    ownerMemberId: '',
    referralDate: new Date().toISOString().slice(0, 10),
    stageStatus: 'indicado' as ReferralStageStatus,
    notes: '',
  });

  const [journeyModalId, setJourneyModalId] = useState<string | null>(null);
  const [partnerDetailsRelationshipId, setPartnerDetailsRelationshipId] = useState<string | null>(null);
  const [followUpForm, setFollowUpForm] = useState({
    title: '',
    dueDate: new Date().toISOString().slice(0, 10),
    ownerMemberId: '',
  });
  const [journeySaving, setJourneySaving] = useState(false);
  const [journeyError, setJourneyError] = useState<string | null>(null);
  const [followUpSaving, setFollowUpSaving] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  const partnerStatuses = useMemo(
    () => getWorkspacePartnerStatuses(dataset?.workspace),
    [dataset?.workspace]
  );

  const statusLabelMap = useMemo(
    () => new Map(partnerStatuses.map((s) => [s.key, s.label])),
    [partnerStatuses]
  );

  const performance = useMemo(() => {
    if (!dataset) return [];
    return computePartnerPerformance({
      contacts: dataset.contacts,
      relationships: dataset.contactRelationships,
      referrals: dataset.referrals,
      sales: dataset.sales,
      logs: dataset.communicationLogs,
    });
  }, [dataset]);

  const commissionByPartner = useMemo(
    () => calculatePartnerCommissions(dataset?.sales || []),
    [dataset?.sales]
  );

  const networkReport = useMemo(() => {
    if (!dataset) return null;
    return analyzePartnerNetwork({
      contacts: dataset.contacts,
      relationships: dataset.contactRelationships,
      referrals: dataset.referrals,
      sales: dataset.sales,
      logs: dataset.communicationLogs,
    });
  }, [dataset]);

  const candidates = useMemo(() => {
    if (!dataset) return [];
    const q = search.trim().toLowerCase();
    return dataset.contactRelationships
      .filter((r) => r.relationshipType === 'potencial_parceiro' && r.status !== 'encerrado')
      .map((rel) => ({
        rel,
        contact: dataset.contacts.find((c) => c.id === rel.contactId),
      }))
      .filter((x) => {
        if (!x.contact || x.contact.archived) return false;
        if (!q) return true;
        return `${x.contact.fullName} ${x.contact.email} ${x.contact.sector}`.toLowerCase().includes(q);
      });
  }, [dataset, search]);

  const filteredPartners = useMemo(() => {
    const q = search.trim().toLowerCase();
    return performance.filter((row) => {
      if (statusFilter && row.relationship.status !== statusFilter) return false;
      if (q) {
        const text = `${row.contact.fullName} ${row.contact.email} ${row.contact.sector} ${row.relationship.source}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [performance, statusFilter, search]);

  const filteredReferrals = useMemo(() => {
    if (!dataset) return [];
    const q = search.trim().toLowerCase();
    return dataset.referrals.filter((ref) => {
      if (referralStageFilter && ref.stageStatus !== referralStageFilter) return false;
      if (q) {
        const partner = dataset.contacts.find((c) => c.id === ref.partnerContactId);
        const client = dataset.contacts.find((c) => c.id === ref.clientContactId);
        const text = `${partner?.fullName ?? ''} ${client?.fullName ?? ''} ${ref.notes}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [dataset, referralStageFilter, search]);

  if (!dataset || !networkReport) return null;

  const currency = dataset.workspace.currency;
  const activeContacts = dataset.contacts.filter((c) => !c.archived);
  const partnerContacts = activeContacts.filter((c) =>
    dataset.contactRelationships.some((r) => r.contactId === c.id && r.relationshipType === 'parceiro')
  );

  const journeyRelationship = dataset.contactRelationships.find((r) => r.id === journeyModalId) || null;
  const journeyContact = journeyRelationship
    ? dataset.contacts.find((contact) => contact.id === journeyRelationship.contactId)
    : null;
  const journeyTasks = journeyRelationship
    ? dataset.tasks
        .filter((task) => task.relationshipId === journeyRelationship.id && task.status !== 'concluida' && task.status !== 'cancelada')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    : [];
  const commissionTotal = [...commissionByPartner.values()].reduce((sum, value) => sum + value, 0);

  const openContactProfile = (contactId: string) => {
    setSelectedContactId(contactId);
    setActiveModule('contacts');
  };

  const openPartnerDetails = (relationshipId: string) => setPartnerDetailsRelationshipId(relationshipId);
  const openPartnerDetailsForContact = (contactId: string) => {
    const relationship = dataset.contactRelationships.find((item) =>
      item.contactId === contactId && (item.relationshipType === 'parceiro' || item.relationshipType === 'potencial_parceiro')
    );
    if (relationship) openPartnerDetails(relationship.id);
    else openContactProfile(contactId);
  };

  const saveJourneyChanges = async (patch: Parameters<typeof updateRelationship>[1]) => {
    if (!journeyRelationship) return;
    setJourneyError(null);
    setJourneySaving(true);
    try {
      await updateRelationship(journeyRelationship.id, patch);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Não foi possível guardar a alteração.';
      setJourneyError(message);
      notify('error', message);
    } finally {
      setJourneySaving(false);
    }
  };

  const activateJourneyPartner = async () => {
    if (!journeyRelationship || !journeyContact) return;
    setJourneyError(null);
    setJourneySaving(true);
    try {
      await activatePartner(journeyContact.id, { relationshipId: journeyRelationship.id });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Não foi possível activar o parceiro.';
      setJourneyError(message);
      notify('error', message);
    } finally {
      setJourneySaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clube de Parceiros"
        subtitle="Acompanhe cada parceiro desde o cadastro até à fidelização, incluindo indicações, vendas e comissão apurada."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {can('referrals.manage') && (
              <SecondaryButton
                onClick={() => {
                  setReferralForm({
                    partnerContactId: partnerContacts[0]?.id || '',
                    clientContactId: activeContacts.find((c) => c.id !== partnerContacts[0]?.id)?.id || '',
                    ownerMemberId: dataset.currentMember.id,
                    referralDate: new Date().toISOString().slice(0, 10),
                    stageStatus: 'indicado',
                    notes: '',
                  });
                  setReferralModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Registar Indicação
              </SecondaryButton>
            )}
            {can('partners.manage') && (
              <PrimaryButton
                onClick={() => {
                  setPartnerForm({
                    contactId: activeContacts[0]?.id || '',
                    relationshipType: 'potencial_parceiro',
                    status: 'registado',
                    source: 'Convite Directo',
                    ownerMemberId: dataset.currentMember.id,
                    trainingCompleted: false,
                    nextAction: '',
                    notes: '',
                  });
                  setAddPartnerOpen(true);
                }}
              >
                <Handshake className="h-4 w-4" />
                Associar Parceiro
              </PrimaryButton>
            )}
          </div>
        }
      />

      {/* Resumo numérico da rede */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        <div className="rounded-xl border border-[#E8EBEF] bg-white p-4">
          <p className="text-[11px] font-medium text-[#6B778C]">Candidatos</p>
          <p className="mt-1 text-xl font-bold text-[#172B4D] tabular-nums">{networkReport.totalCandidates}</p>
        </div>
        <div className="rounded-xl border border-[#E8EBEF] bg-white p-4">
          <p className="text-[11px] font-medium text-[#6B778C]">Parceiros activos</p>
          <p className="mt-1 text-xl font-bold text-[#047857] tabular-nums">{networkReport.activePartners}</p>
        </div>
        <div className="rounded-xl border border-[#E8EBEF] bg-white p-4">
          <p className="text-[11px] font-medium text-[#6B778C]">Sem activação</p>
          <p className="mt-1 text-xl font-bold text-[#F96326] tabular-nums">{networkReport.registeredPartners}</p>
        </div>
        <div className="rounded-xl border border-[#E8EBEF] bg-white p-4">
          <p className="text-[11px] font-medium text-[#6B778C]">Inactivos / Suspensos</p>
          <p className="mt-1 text-xl font-bold text-[#B91C1C] tabular-nums">{networkReport.inactivePartners}</p>
        </div>
        <div className="rounded-xl border border-[#E8EBEF] bg-white p-4">
          <p className="text-[11px] font-medium text-[#6B778C]">Clientes indicados</p>
          <p className="mt-1 text-xl font-bold text-[#172B4D] tabular-nums">{dataset.referrals.length}</p>
        </div>
        <div className="rounded-xl border border-[#E8EBEF] bg-white p-4">
          <p className="text-[11px] font-medium text-[#6B778C]">Volume originado (30d)</p>
          <p className="mt-1 text-lg font-bold text-[#172B4D] tabular-nums">
            {formatCurrency(networkReport.periodComparison.currentPartnerRevenue, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E8EBEF] bg-white p-4">
          <p className="text-[11px] font-medium text-[#6B778C]">Comissão apurada</p>
          <p className="mt-1 text-lg font-bold text-[#047857] tabular-nums">
            {formatCurrency(commissionTotal, currency)}
          </p>
          <p className="mt-1 text-[10px] text-[#6B778C]">{Math.round(PARTNER_COMMISSION_RATE * 100)}% sobre vendas totalmente pagas</p>
        </div>
      </div>

      {/* Navegação interna por separadores */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EBEF] pb-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Secções de parceiros e indicações">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'network'}
            onClick={() => setTab('network')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'network' ? 'bg-[#172B4D] text-white' : 'bg-[#F7F8FA] text-[#5E6C84] hover:text-[#172B4D]'
            }`}
          >
            Jornada do Parceiro ({performance.length + candidates.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'referrals'}
            onClick={() => setTab('referrals')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'referrals' ? 'bg-[#172B4D] text-white' : 'bg-[#F7F8FA] text-[#5E6C84] hover:text-[#172B4D]'
            }`}
          >
            Indicações e Vendas ({dataset.referrals.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'intelligence'}
            onClick={() => setTab('intelligence')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'intelligence' ? 'bg-[#172B4D] text-white' : 'bg-[#F7F8FA] text-[#5E6C84] hover:text-[#172B4D]'
            }`}
          >
            Acompanhamento e Indicadores
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Pesquisar parceiro, candidato ou cliente..."
          />
          {tab === 'network' && (
            <select
              aria-label="Filtrar estado do parceiro"
              className="rounded-lg border border-[#E8EBEF] bg-white px-3 py-2 text-xs text-[#252A34]"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Todos os estados</option>
              {partnerStatuses.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          )}
          {tab === 'referrals' && (
            <select
              aria-label="Filtrar estado da indicação"
              className="rounded-lg border border-[#E8EBEF] bg-white px-3 py-2 text-xs text-[#252A34]"
              value={referralStageFilter}
              onChange={(e) => setReferralStageFilter(e.target.value)}
            >
              <option value="">Todos os estados</option>
              {(Object.keys(REFERRAL_STAGE_LABELS) as ReferralStageStatus[]).map((k) => (
                <option key={k} value={k}>
                  {REFERRAL_STAGE_LABELS[k]}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* TAB 1: REDE DE PARCEIROS */}
      {tab === 'network' && (
        <div className="space-y-6">
          {filteredPartners.length === 0 ? (
            <EmptyState
              title="Sem parceiros neste filtro"
              description="Associe o relacionamento de parceiro a qualquer contacto existente sem duplicar registos."
              actionLabel={can('partners.manage') ? 'Associar Parceiro' : undefined}
              onAction={can('partners.manage') ? () => setAddPartnerOpen(true) : undefined}
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#E8EBEF] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E8EBEF] bg-[#F7F8FA] text-xs font-semibold text-[#5E6C84]">
                    <tr>
                      <th className="px-4 py-3">Parceiro (Contacto Único)</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3">Etapa da jornada</th>
                      <th className="px-4 py-3">Responsável / Formação</th>
                      <th className="px-4 py-3 text-right">Indicados</th>
                      <th className="px-4 py-3 text-right">Oport. / Negoc.</th>
                      <th className="px-4 py-3 text-right">Vendas</th>
                      <th className="px-4 py-3 text-right">Volume Originado</th>
                      <th className="px-4 py-3 text-right">Comissão Apurada</th>
                      <th className="px-4 py-3 text-right">Acções</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EBEF]">
                    {filteredPartners.map((row) => {
                      const owner = dataset.members.find((m) => m.id === row.relationship.ownerMemberId);
                      const isClientToo = dataset.contactRelationships.some(
                        (r) => r.contactId === row.contact.id && r.relationshipType === 'cliente'
                      );
                      const statusLabel = statusLabelMap.get(row.relationship.status) || row.relationship.status;
                      return (
                        <tr
                          key={row.relationship.id}
                          onClick={() => openPartnerDetails(row.relationship.id)}
                          onKeyDown={(event) => {
                            if (event.target !== event.currentTarget) return;
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              openPartnerDetails(row.relationship.id);
                            }
                          }}
                          tabIndex={0}
                          aria-label={`Ver detalhes de ${row.contact.fullName}`}
                          className="cursor-pointer hover:bg-[#F7F8FA] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F96326]"
                        >
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => openPartnerDetails(row.relationship.id)}
                              className="font-semibold text-[#172B4D] hover:text-[#F96326] text-left"
                            >
                              {row.contact.fullName}
                            </button>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B778C]">
                              <span>Inscrição: {formatDatePT(row.relationship.joinedAt)}</span>
                              {isClientToo && (
                                <span className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-0.5 font-medium text-[#1E3A8A]">
                                  Também é Cliente
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {can('partners.manage') ? (
                              <select
                                aria-label={`Estado de ${row.contact.fullName}`}
                                value={row.relationship.status}
                                onClick={(event) => event.stopPropagation()}
                                onChange={(e) => {
                                  const nextStatus = e.target.value;
                                  void updateRelationship(row.relationship.id, {
                                    status: nextStatus,
                                    activatedAt:
                                      nextStatus === 'activo' && !row.relationship.activatedAt
                                        ? new Date().toISOString().slice(0, 10)
                                        : row.relationship.activatedAt,
                                  });
                                }}
                                className="rounded border border-[#E8EBEF] bg-white px-2 py-1 text-xs font-medium text-[#172B4D]"
                              >
                                {partnerStatuses.map((s) => (
                                  <option key={s.key} value={s.key}>
                                    {s.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="rounded border border-[#E8EBEF] bg-[#F7F8FA] px-2 py-0.5 text-xs font-medium text-[#172B4D]">
                                {statusLabel}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                              row.relationship.journeyStage === 'validar_migracao'
                                ? 'bg-[#FFF7ED] text-[#9A3412]'
                                : 'bg-[#EFF6FF] text-[#1E3A8A]'
                            }`}>
                              {PARTNER_JOURNEY_STAGES.find((stage) => stage.key === (row.relationship.journeyStage || 'validar_migracao'))?.label || 'Etapa por validar'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <div className="font-medium text-[#172B4D]">{owner?.fullName || 'Não atribuído'}</div>
                            <div className="text-[#6B778C]">
                              {row.relationship.trainingCompleted ? 'Formação concluída' : 'Formação pendente'}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-xs font-semibold text-[#172B4D]">
                            {row.referredClients}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-xs text-[#5E6C84]">
                            {row.opportunitiesCreated} / {row.inNegotiation}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-xs font-semibold text-[#047857]">
                            {row.closedSales} ({row.conversionRate}%)
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-xs font-bold text-[#172B4D]">
                            {formatCurrency(row.salesVolume, currency)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-xs font-bold text-[#047857]">
                            {formatCurrency(commissionByPartner.get(row.contact.id) || 0, currency)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {can('partners.manage') && (
                                <button
                                  type="button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    setJourneyModalId(row.relationship.id);
                                  }}
                                  className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#172B4D] hover:bg-[#F7F8FA]"
                                >
                                  Jornada
                                </button>
                              )}
                              {can('partners.manage') && row.relationship.status !== 'activo' && (
                                <button
                                  type="button"
                                  disabled={!isPartnerReadyForActivation(row.relationship)}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    void activatePartner(row.contact.id, {
                                      relationshipId: row.relationship.id,
                                    });
                                  }}
                                  className="rounded-md bg-[#F96326] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#EA580C]"
                                >
                                  Activar
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  openContactProfile(row.contact.id);
                                }}
                                className="rounded-md border border-[#E8EBEF] bg-white px-2.5 py-1 text-xs font-medium text-[#172B4D] hover:bg-[#F7F8FA]"
                              >
                                Perfil 360°
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Candidatos em processo de recrutamento */}
          {candidates.length > 0 && (
            <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#172B4D]">Potenciais Parceiros em Recrutamento</h2>
                  <p className="text-xs text-[#5E6C84]">
                    Conclua a validação e o onboarding nesta jornada antes de activar o parceiro.
                  </p>
                </div>
                <GhostButton onClick={() => setActiveModule('contacts')}>
                  <GitBranch className="h-4 w-4" />
                  Ver Contactos
                </GhostButton>
              </div>
              <div className="divide-y divide-[#E8EBEF]">
                {candidates.map(({ rel, contact }) => {
                  const owner = dataset.members.find((m) => m.id === rel.ownerMemberId);
                  return (
                    <div
                      key={rel.id}
                      onClick={() => openPartnerDetails(rel.id)}
                      className="flex cursor-pointer flex-wrap items-center justify-between gap-3 py-3 hover:bg-[#F7F8FA]"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => openPartnerDetails(rel.id)}
                          className="text-sm font-semibold text-[#172B4D] hover:text-[#F96326]"
                        >
                          {contact!.fullName}
                        </button>
                        <p className="text-xs text-[#5E6C84]">
                          Origem: {rel.source || '—'} · Responsável: {owner?.fullName || '—'} · Estado:{' '}
                          {statusLabelMap.get(rel.status) || rel.status} · Jornada: {PARTNER_JOURNEY_STAGES.find((stage) => stage.key === (rel.journeyStage || 'cadastrar'))?.label || 'Cadastro'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {can('partners.manage') && (
                          <span onClick={(event) => event.stopPropagation()}>
                            <SecondaryButton onClick={() => setJourneyModalId(rel.id)}>Acompanhar jornada</SecondaryButton>
                          </span>
                        )}
                        {can('partners.manage') && (
                          <span onClick={(event) => event.stopPropagation()}>
                            <PrimaryButton
                              disabled={!isPartnerReadyForActivation(rel)}
                              onClick={() => void activatePartner(contact!.id, { relationshipId: rel.id })}
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              Activar parceiro
                            </PrimaryButton>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: INDICAÇÕES E ATRIBUIÇÃO */}
      {tab === 'referrals' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#E8EBEF] bg-[#F7F8FA] p-3.5 text-xs text-[#5E6C84]">
            Cada indicação distingue estritamente a etapa real: <strong>Cliente indicado</strong> →{' '}
            <strong>Oportunidade criada</strong> → <strong>Venda em negociação</strong> →{' '}
            <strong>Venda concretizada</strong> ou <strong>perdida</strong>. A atribuição ao parceiro de origem mantém-se intacta mesmo quando outro vendedor fecha a venda.
          </div>

          {filteredReferrals.length === 0 ? (
            <EmptyState
              title="Nenhuma indicação registada neste filtro"
              description="Registe uma indicação manual para rastrear a origem de clientes, oportunidades e vendas."
              actionLabel={can('referrals.manage') ? 'Registar Indicação' : undefined}
              onAction={can('referrals.manage') ? () => setReferralModalOpen(true) : undefined}
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#E8EBEF] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E8EBEF] bg-[#F7F8FA] text-xs font-semibold text-[#5E6C84]">
                    <tr>
                      <th className="px-4 py-3">Cliente Indicado</th>
                      <th className="px-4 py-3">Parceiro de Origem</th>
                      <th className="px-4 py-3">Responsável Comercial</th>
                      <th className="px-4 py-3">Estado no Ciclo</th>
                      <th className="px-4 py-3">Data</th>
                      <th className="px-4 py-3 text-right">Valor Associado</th>
                      <th className="px-4 py-3 text-right">Acções</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EBEF]">
                    {filteredReferrals.map((ref) => {
                      const partner = dataset.contacts.find((c) => c.id === ref.partnerContactId);
                      const client = dataset.contacts.find((c) => c.id === ref.clientContactId);
                      const owner = dataset.members.find((m) => m.id === ref.ownerMemberId);
                      const sale = ref.saleId ? dataset.sales.find((s) => s.id === ref.saleId) : null;
                      const value = sale ? sale.finalAmount : 0;
                      return (
                        <tr key={ref.id} className="hover:bg-[#F7F8FA]">
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => client && openContactProfile(client.id)}
                              className="font-semibold text-[#172B4D] hover:text-[#F96326] text-left"
                            >
                              {client?.fullName || 'Cliente removido'}
                            </button>
                            {ref.notes && <p className="text-xs text-[#6B778C] truncate max-w-xs">{ref.notes}</p>}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <button
                              type="button"
                              onClick={() => partner && openPartnerDetailsForContact(partner.id)}
                              className="font-semibold text-[#172B4D] hover:text-[#F96326]"
                            >
                              {partner?.fullName || 'Parceiro'}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#5E6C84]">{owner?.fullName || '—'}</td>
                          <td className="px-4 py-3">
                            {can('referrals.manage') ? (
                              <select
                                aria-label={`Estado da indicação ${client?.fullName || ref.id}`}
                                value={ref.stageStatus}
                                onChange={(e) =>
                                  void updateReferral(ref.id, {
                                    stageStatus: e.target.value as ReferralStageStatus,
                                  })
                                }
                                className={`rounded border px-2 py-1 text-xs font-semibold ${REFERRAL_STAGE_STYLES[ref.stageStatus]}`}
                              >
                                {(Object.keys(REFERRAL_STAGE_LABELS) as ReferralStageStatus[]).map((k) => (
                                  <option key={k} value={k}>
                                    {REFERRAL_STAGE_LABELS[k]}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span
                                className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${REFERRAL_STAGE_STYLES[ref.stageStatus]}`}
                              >
                                {REFERRAL_STAGE_LABELS[ref.stageStatus]}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#5E6C84] tabular-nums">
                            {formatDatePT(ref.referralDate)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-xs font-bold text-[#172B4D]">
                            {value > 0 ? formatCurrency(value, currency) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {can('referrals.manage') && (
                                <button
                                  type="button"
                                  aria-label={`Remover indicação de ${client?.fullName || ref.id}`}
                                  onClick={() => void deleteReferral(ref.id)}
                                  className="rounded-md p-1.5 text-[#5E6C84] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: INTELIGÊNCIA E RECRUTAMENTO */}
      {tab === 'intelligence' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Funil de Recrutamento */}
          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#172B4D]">Eficiência do Funil de Recrutamento</h2>
                <p className="text-xs text-[#5E6C84]">
                  {networkReport.recruitmentFunnel.pipelineName} · Taxa de eficiência:{' '}
                  <strong className="text-[#172B4D]">{networkReport.recruitmentFunnel.efficiencyRate}%</strong>
                </p>
              </div>
              <GitBranch className="h-5 w-5 text-[#F96326]" />
            </div>

            {networkReport.recruitmentFunnel.dropOffStageName && (
              <div className="rounded-lg border border-[#FED7AA] bg-[#FFF7ED] p-3 text-xs text-[#9A3412]">
                Maior concentração de processos em aberto na etapa:{' '}
                <strong>{networkReport.recruitmentFunnel.dropOffStageName}</strong>
              </div>
            )}

            <div className="space-y-2">
              {networkReport.recruitmentFunnel.stages.map((st) => (
                <div key={st.stageName} className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#252A34]">{st.stageName}</span>
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-28 overflow-hidden rounded bg-[#F7F8FA]">
                      <div
                        className="h-full bg-[#172B4D]"
                        style={{
                          width: `${
                            networkReport.recruitmentFunnel.totalProcesses > 0
                              ? Math.round((st.count / networkReport.recruitmentFunnel.totalProcesses) * 100)
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                    <span className="w-6 text-right font-mono-num font-bold text-[#172B4D]">{st.count}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Comparativo entre períodos */}
          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#172B4D]">Comparação Entre Períodos (30 dias)</h2>
                <p className="text-xs text-[#5E6C84]">Evolução da rede face aos 30 dias anteriores.</p>
              </div>
              <TrendingUp className="h-5 w-5 text-[#047857]" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-4">
                <p className="text-xs text-[#5E6C84]">Indicações (últimos 30d)</p>
                <p className="mt-1 text-2xl font-bold text-[#172B4D] tabular-nums">
                  {networkReport.periodComparison.currentReferrals}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#5E6C84]">
                  Anterior: {networkReport.periodComparison.previousReferrals} (
                  {networkReport.periodComparison.referralsDeltaPct >= 0 ? '+' : ''}
                  {networkReport.periodComparison.referralsDeltaPct}%)
                </p>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-4">
                <p className="text-xs text-[#5E6C84]">Vendas de Parceiros (30d)</p>
                <p className="mt-1 text-lg font-bold text-[#172B4D] tabular-nums">
                  {formatCurrency(networkReport.periodComparison.currentPartnerRevenue, currency)}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#5E6C84]">
                  Anterior: {formatCurrency(networkReport.periodComparison.previousPartnerRevenue, currency)}
                </p>
              </div>
            </div>
            <div className="space-y-2 border-t border-[#E8EBEF] pt-3">
              <h3 className="text-xs font-bold text-[#172B4D]">Parceiros que Mais Indicam vs Mais Convertem</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#6B778C]">Top Indicadores</p>
                  {networkReport.topReferrers.length === 0 ? (
                    <p className="text-xs text-[#5E6C84]">Sem indicações registadas.</p>
                  ) : (
                    networkReport.topReferrers.map((p) => (
                      <div key={p.relationship.id} className="flex justify-between text-xs">
                        <span className="font-medium text-[#172B4D] truncate">{p.contact.fullName}</span>
                        <span className="font-mono-num font-bold text-[#F96326]">{p.referredClients} ind.</span>
                      </div>
                    ))
                  )}
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#6B778C]">Maior Taxa de Conversão</p>
                  {networkReport.topConverters.length === 0 ? (
                    <p className="text-xs text-[#5E6C84]">Sem conversões registadas.</p>
                  ) : (
                    networkReport.topConverters.map((p) => (
                      <div key={p.relationship.id} className="flex justify-between text-xs">
                        <span className="font-medium text-[#172B4D] truncate">{p.contact.fullName}</span>
                        <span className="font-mono-num font-bold text-[#047857]">{p.conversionRate}%</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Parceiros registados nunca activados */}
          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#F96326]" />
              <h2 className="text-sm font-bold text-[#172B4D]">
                Parceiros Registados Sem Activação ({networkReport.neverActivatedPartners.length})
              </h2>
            </div>
            {networkReport.neverActivatedPartners.length === 0 ? (
              <p className="text-xs text-[#5E6C84]">Todos os parceiros recentes foram activados atempadamente.</p>
            ) : (
              <div className="divide-y divide-[#E8EBEF]">
                {networkReport.neverActivatedPartners.map((row) => (
                  <div
                    key={row.relationship.id}
                    onClick={() => openPartnerDetails(row.relationship.id)}
                    className="flex cursor-pointer items-center justify-between gap-2 py-2.5 hover:bg-[#F7F8FA]"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => openPartnerDetails(row.relationship.id)}
                        className="text-xs font-bold text-[#172B4D] hover:text-[#F96326]"
                      >
                        {row.contact.fullName}
                      </button>
                      <p className="text-[11px] text-[#5E6C84]">
                        Inscrito em {formatDatePT(row.relationship.joinedAt)} · Estado:{' '}
                        {statusLabelMap.get(row.relationship.status) || row.relationship.status}
                      </p>
                    </div>
                    {can('partners.manage') && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          void activatePartner(row.contact.id, { relationshipId: row.relationship.id });
                        }}
                        className="rounded-md bg-[#F96326] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#EA580C]"
                      >
                        Activar Agora
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Parceiros para reactivação */}
          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#172B4D]" />
              <h2 className="text-sm font-bold text-[#172B4D]">
                Parceiros Inactivos ou Para Reactivação ({networkReport.becameInactivePartners.length})
              </h2>
            </div>
            {networkReport.becameInactivePartners.length === 0 ? (
              <p className="text-xs text-[#5E6C84]">Sem parceiros em risco de inactividade.</p>
            ) : (
              <div className="divide-y divide-[#E8EBEF]">
                {networkReport.becameInactivePartners.map((row) => (
                  <div
                    key={row.relationship.id}
                    onClick={() => openPartnerDetails(row.relationship.id)}
                    className="flex cursor-pointer items-center justify-between gap-2 py-2.5 hover:bg-[#F7F8FA]"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => openPartnerDetails(row.relationship.id)}
                        className="text-xs font-bold text-[#172B4D] hover:text-[#F96326]"
                      >
                        {row.contact.fullName}
                      </button>
                      <p className="text-[11px] text-[#5E6C84]">
                        Última actividade: {row.lastActivityAt ? formatDatePT(row.lastActivityAt) : '—'} ·{' '}
                        {row.referredClients} indicações históricas
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        openContactProfile(row.contact.id);
                      }}
                      className="rounded-md border border-[#E8EBEF] bg-[#F7F8FA] px-2.5 py-1 text-xs font-medium text-[#172B4D] hover:bg-white"
                    >
                      Planear Reactivação
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <PartnerDetailsModal
        relationshipId={partnerDetailsRelationshipId}
        onClose={() => setPartnerDetailsRelationshipId(null)}
      />

      <Modal
        open={Boolean(journeyRelationship)}
        onClose={() => setJourneyModalId(null)}
        title={journeyContact ? `Jornada de ${journeyContact.fullName}` : 'Jornada do parceiro'}
      >
        {journeyRelationship && journeyContact && (
          <div className="space-y-5">
            <div className="rounded-xl border border-[#E8EBEF] bg-[#F7F8FA] p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6B778C]">Etapa actual</p>
              <select
                aria-label="Etapa da jornada do parceiro"
                className={`${inputClassName} mt-2`}
                value={journeyRelationship.journeyStage || 'validar_migracao'}
                disabled={journeySaving}
                onChange={(event) => void saveJourneyChanges({ journeyStage: event.target.value as PartnerJourneyStage })}
              >
                {PARTNER_JOURNEY_STAGES.map((stage) => (
                  <option key={stage.key} value={stage.key}>{stage.label}</option>
                ))}
              </select>
              {(journeyRelationship.journeyStage || 'validar_migracao') === 'validar_migracao' && (
                <p className="mt-2 text-xs text-[#9A3412]">Esta relação já existia antes da nova jornada. Confirme a etapa actual com a coordenação.</p>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[#172B4D]">Validação e integração</h3>
              {journeyError && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  Não foi possível guardar esta alteração. {journeyError}
                </p>
              )}
              {journeySaving && <p role="status" className="text-xs text-[#6B778C]">A guardar alteração…</p>}
              {([
                ['registrationValidated', 'Cadastro validado'],
                ['integrationCompleted', 'Integração concluída'],
                ['preparationCompleted', 'Preparação comercial concluída'],
                ['trainingCompleted', 'Capacitação concluída'],
              ] as const).map(([field, label]) => (
                <label key={field} className="flex items-start gap-2 rounded-lg border border-[#E8EBEF] p-3 text-xs text-[#252A34]">
                  <input
                    type="checkbox"
                    checked={Boolean(journeyRelationship[field])}
                    disabled={journeySaving}
                    onChange={(event) => void saveJourneyChanges({ [field]: event.target.checked })}
                    className="mt-0.5"
                  />
                  <span>{label}</span>
                </label>
              ))}
              <p className="text-[11px] text-[#6B778C]">A ativação só fica disponível quando os quatro requisitos estiverem concluídos.</p>
            </div>

            <div className="flex justify-end gap-2">
              {journeyRelationship.status !== 'activo' && isPartnerReadyForActivation(journeyRelationship) && (
                <PrimaryButton disabled={journeySaving} onClick={() => void activateJourneyPartner()}>
                  <CheckCircle2 className="h-4 w-4" />
                  Activar parceiro
                </PrimaryButton>
              )}
              <GhostButton onClick={() => setJourneyModalId(null)}>Fechar</GhostButton>
            </div>

            <div className="border-t border-[#E8EBEF] pt-4">
              <h3 className="text-sm font-bold text-[#172B4D]">Próxima acção da coordenação</h3>
              <form
                className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2"
                onSubmit={async (event) => {
                  event.preventDefault();
                  setFollowUpError(null);
                  setFollowUpSaving(true);
                  try {
                    await createTask({
                      title: followUpForm.title.trim(),
                      taskType: 'acompanhamento_parceiro',
                      dueDate: followUpForm.dueDate,
                      ownerMemberId: followUpForm.ownerMemberId || journeyRelationship.ownerMemberId || dataset.currentMember.id,
                      relationshipId: journeyRelationship.id,
                      contactId: journeyContact.id,
                      description: `Acompanhamento da etapa: ${PARTNER_JOURNEY_STAGES.find((stage) => stage.key === journeyRelationship.journeyStage)?.label || 'Etapa por validar'}`,
                    });
                    setFollowUpForm({ title: '', dueDate: new Date().toISOString().slice(0, 10), ownerMemberId: journeyRelationship.ownerMemberId || '' });
                  } catch (error) {
                    const message = error instanceof Error ? error.message : 'Não foi possível agendar o acompanhamento.';
                    setFollowUpError(message);
                    notify('error', message);
                  } finally {
                    setFollowUpSaving(false);
                  }
                }}
              >
                <div>
                  <FieldLabel required>Acção a realizar</FieldLabel>
                  <input required className={inputClassName} value={followUpForm.title} onChange={(event) => setFollowUpForm({ ...followUpForm, title: event.target.value })} placeholder="Ex.: Fazer contacto de boas-vindas" />
                </div>
                <div>
                  <FieldLabel>Data de acompanhamento</FieldLabel>
                  <input type="date" className={inputClassName} value={followUpForm.dueDate} onChange={(event) => setFollowUpForm({ ...followUpForm, dueDate: event.target.value })} />
                </div>
                <div>
                  <FieldLabel>Responsável</FieldLabel>
                  <select className={inputClassName} value={followUpForm.ownerMemberId || journeyRelationship.ownerMemberId || dataset.currentMember.id} onChange={(event) => setFollowUpForm({ ...followUpForm, ownerMemberId: event.target.value })}>
                    {dataset.members.map((member) => <option key={member.id} value={member.id}>{member.fullName}</option>)}
                  </select>
                </div>
                <div className="flex items-end">
                  <PrimaryButton type="submit" disabled={followUpSaving}><Plus className="h-4 w-4" /> {followUpSaving ? 'A agendar…' : 'Agendar acompanhamento'}</PrimaryButton>
                </div>
              </form>
              {followUpError && (
                <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  Não foi possível agendar o acompanhamento. {followUpError}
                </p>
              )}
              {journeyTasks.length > 0 && (
                <div className="mt-3 divide-y divide-[#E8EBEF] rounded-lg border border-[#E8EBEF] bg-white">
                  {journeyTasks.slice(0, 5).map((task) => (
                    <div key={task.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                      <span className="font-medium text-[#172B4D]">{task.title}</span>
                      <span className="shrink-0 text-[#6B778C]">{formatDatePT(task.dueDate)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Associar Parceiro / Candidato a Contacto Existente */}
      <Modal
        open={addPartnerOpen}
        onClose={() => setAddPartnerOpen(false)}
        title="Associar Relacionamento de Parceiro a Contacto"
      >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const created = await createRelationship({
              contactId: partnerForm.contactId,
              relationshipType: partnerForm.relationshipType,
              status: partnerForm.status,
              source: partnerForm.source,
              ownerMemberId: partnerForm.ownerMemberId || dataset.currentMember.id,
              trainingCompleted: partnerForm.trainingCompleted,
              nextAction: partnerForm.nextAction,
              notes: partnerForm.notes,
            });
            if (created) setAddPartnerOpen(false);
          }}
        >
          <p className="text-xs text-[#5E6C84]">
            A identidade principal permanece única: o contacto pode manter simultaneamente o papel de cliente, potencial cliente ou fornecedor.
          </p>
          <div>
            <FieldLabel required>Contacto existente</FieldLabel>
            <select
              required
              className={inputClassName}
              value={partnerForm.contactId}
              onChange={(e) => setPartnerForm({ ...partnerForm, contactId: e.target.value })}
            >
              <option value="">Seleccione um contacto...</option>
              {activeContacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.email || c.phone || c.sector})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Tipo</FieldLabel>
              <select
                className={inputClassName}
                value={partnerForm.relationshipType}
                onChange={(e) => setPartnerForm({ ...partnerForm, relationshipType: e.target.value })}
              >
                <option value="parceiro">Parceiro Comercial</option>
                <option value="potencial_parceiro">Potencial Parceiro (Candidato)</option>
              </select>
            </div>
            <div>
              <FieldLabel>Estado inicial</FieldLabel>
              <select
                className={inputClassName}
                value={partnerForm.status}
                onChange={(e) => setPartnerForm({ ...partnerForm, status: e.target.value })}
              >
                {partnerStatuses.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel>Origem do recrutamento</FieldLabel>
              <input
                className={inputClassName}
                value={partnerForm.source}
                onChange={(e) => setPartnerForm({ ...partnerForm, source: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Responsável pelo acompanhamento</FieldLabel>
              <select
                className={inputClassName}
                value={partnerForm.ownerMemberId}
                onChange={(e) => setPartnerForm({ ...partnerForm, ownerMemberId: e.target.value })}
              >
                {dataset.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#252A34]">
            <input
              type="checkbox"
              checked={partnerForm.trainingCompleted}
              onChange={(e) => setPartnerForm({ ...partnerForm, trainingCompleted: e.target.checked })}
            />
            <span>Formação inicial já realizada</span>
          </label>
          <div>
            <FieldLabel>Próxima acção</FieldLabel>
            <input
              className={inputClassName}
              value={partnerForm.nextAction}
              onChange={(e) => setPartnerForm({ ...partnerForm, nextAction: e.target.value })}
              placeholder="Ex: Agendar sessão de onboarding"
            />
          </div>
          <div>
            <FieldLabel>Observações</FieldLabel>
            <textarea
              rows={2}
              className={inputClassName}
              value={partnerForm.notes}
              onChange={(e) => setPartnerForm({ ...partnerForm, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <GhostButton onClick={() => setAddPartnerOpen(false)}>Cancelar</GhostButton>
            <PrimaryButton type="submit">Guardar Relacionamento</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Modal Registar Indicação Manual */}
      <Modal
        open={referralModalOpen}
        onClose={() => setReferralModalOpen(false)}
        title="Registar Indicação de Cliente"
      >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const created = await createReferral(referralForm);
            if (created) setReferralModalOpen(false);
          }}
        >
          <p className="text-xs text-[#5E6C84]">
            Registe o parceiro que indicou e o cliente indicado. Uma indicação começa como <strong>Cliente indicado</strong> e só conta como venda após fecho real.
          </p>
          <div>
            <FieldLabel required>Parceiro que indicou</FieldLabel>
            <select
              required
              className={inputClassName}
              value={referralForm.partnerContactId}
              onChange={(e) => setReferralForm({ ...referralForm, partnerContactId: e.target.value })}
            >
              <option value="">Seleccione o parceiro...</option>
              {partnerContacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel required>Cliente indicado</FieldLabel>
            <select
              required
              className={inputClassName}
              value={referralForm.clientContactId}
              onChange={(e) => setReferralForm({ ...referralForm, clientContactId: e.target.value })}
            >
              <option value="">Seleccione o cliente...</option>
              {activeContacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Responsável comercial</FieldLabel>
              <select
                className={inputClassName}
                value={referralForm.ownerMemberId}
                onChange={(e) => setReferralForm({ ...referralForm, ownerMemberId: e.target.value })}
              >
                {dataset.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel>Data da indicação</FieldLabel>
              <input
                type="date"
                className={inputClassName}
                value={referralForm.referralDate}
                onChange={(e) => setReferralForm({ ...referralForm, referralDate: e.target.value })}
              />
            </div>
          </div>
          <div>
            <FieldLabel>Notas da indicação</FieldLabel>
            <textarea
              rows={2}
              className={inputClassName}
              value={referralForm.notes}
              onChange={(e) => setReferralForm({ ...referralForm, notes: e.target.value })}
              placeholder="Contexto do interesse do cliente indicado..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <GhostButton onClick={() => setReferralModalOpen(false)}>Cancelar</GhostButton>
            <PrimaryButton type="submit">Registar Indicação</PrimaryButton>
          </div>
        </form>
      </Modal>

    </div>
  );
}
