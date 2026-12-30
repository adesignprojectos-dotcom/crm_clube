import React, { useState } from 'react';
import {
  Building2,
  Clock3,
  ListChecks,
  Plus,
  Shield,
  Target,
  Trash2,
  UserPlus,
  UserRound,
  Users,
} from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import {
  getWorkspaceLeadStatuses,
  getWorkspacePartnerStatuses,
  getWorkspaceRelationshipTypes,
} from '../intelligence/engine';
import { formatDatePT } from '../../lib/formatters';
import { ALL_PERMISSIONS, ROLE_LABELS, ROLE_PERMISSIONS_MAP } from '../../lib/rbac';
import {
  FieldLabel,
  GhostButton,
  Modal,
  PageHeader,
  PrimaryButton,
  inputClassName,
} from '../../components/ui/Primitives';
import type { AttendanceShift, PermissionKey, RoleType, WorkspaceMember } from '../../types/crm';
import { ProfileSettings } from './ProfileSettings';
import { ReportsPage } from '../reports/ReportsPage';

type SettingsTabId = 'perfil' | 'identidade' | 'estrategia' | 'estados' | 'horarios' | 'turnos';

const SETTINGS_TABS: ReadonlyArray<{
  id: SettingsTabId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'perfil',
    label: 'Meu Perfil',
    description: 'Foto, dados pessoais e segurança da conta.',
    icon: UserRound,
  },
  {
    id: 'identidade',
    label: 'Identidade',
    description: 'Nome, contactos, moeda e logótipo da empresa.',
    icon: Building2,
  },
  {
    id: 'estrategia',
    label: 'Estratégia & Público',
    description: 'Áreas de negócio, sectores-alvo, canais e regras do motor.',
    icon: Target,
  },
  {
    id: 'estados',
    label: 'Estados & Relacionamentos',
    description: 'Designações de estados, relacionamentos e parceiros.',
    icon: ListChecks,
  },
  {
    id: 'horarios',
    label: 'Horário de trabalho',
    description: 'Entrada, almoço, saída e dias de trabalho.',
    icon: Clock3,
  },
  {
    id: 'turnos',
    label: 'Turnos & Cargos',
    description: 'Turnos de trabalho e cargos da equipa.',
    icon: Users,
  },
];

export function AdminPages({ modeView }: { modeView: 'reports' | 'users' | 'settings' }) {
  const {
    dataset,
    can,
    updateWorkspace,
    inviteMember,
    updateMember,
    notify,
  } = useCRM();

  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('perfil');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<WorkspaceMember | null>(null);

  const [inviteForm, setInviteForm] = useState({
    fullName: '',
    invitedEmail: '',
    role: 'vendedor' as RoleType,
    teamName: 'Equipa Comercial',
    supervisorMemberId: '',
  });

  const [memberRole, setMemberRole] = useState<RoleType>('vendedor');
  const [memberStatus, setMemberStatus] = useState<WorkspaceMember['status']>('ativo');
  const [memberTeamName, setMemberTeamName] = useState('');
  const [memberSupervisorId, setMemberSupervisorId] = useState('');
  const [memberCustomPerms, setMemberCustomPerms] = useState<PermissionKey[]>([]);

  const [wsForm, setWsForm] = useState(() => ({
    name: dataset?.workspace.name || '',
    sector: dataset?.workspace.sector || '',
    description: dataset?.workspace.description || '',
    location: dataset?.workspace.location || '',
    currency: dataset?.workspace.currency || 'AOA',
    phone: dataset?.workspace.phone || '',
    email: dataset?.workspace.email || '',
    website: dataset?.workspace.website || '',
    businessAreasText: (dataset?.workspace.businessAreas || []).join(', '),
    sectorsText: (dataset?.workspace.targetAudienceConfig.sectors || []).join(', '),
    companySizesText: (dataset?.workspace.targetAudienceConfig.companySizes || []).join(', '),
    decisionRolesText: (dataset?.workspace.targetAudienceConfig.decisionRoles || []).join(', '),
    channelsText: (dataset?.workspace.strategyConfig.channels || []).join(', '),
    stagnationDays: String(dataset?.workspace.strategyConfig.stagnationDays ?? 7),
    contactsImportLimit: String(dataset?.workspace.strategyConfig.contactsImportLimit ?? 500),
    qualificationNotes: dataset?.workspace.strategyConfig.qualificationNotes || '',
    logoDataUrl: dataset?.workspace.strategyConfig.logoDataUrl || '',
  }));

  const [scheduleDraft, setScheduleDraft] = useState(() => dataset?.workspace.strategyConfig.attendanceSchedule ?? {
    startTime: '08:00', lunchStartTime: '12:00', lunchEndTime: '13:00', endTime: '17:00', workDays: [1, 2, 3, 4, 5],
  });

  const [leadStatusesDraft, setLeadStatusesDraft] = useState<Array<{ key: string; label: string }>>(() =>
    getWorkspaceLeadStatuses(dataset?.workspace)
  );
  const [newStatusLabel, setNewStatusLabel] = useState('');

  const [relationshipTypesDraft, setRelationshipTypesDraft] = useState<Array<{ key: string; label: string }>>(() =>
    getWorkspaceRelationshipTypes(dataset?.workspace)
  );
  const [newRelTypeLabel, setNewRelTypeLabel] = useState('');

  const [partnerStatusesDraft, setPartnerStatusesDraft] = useState<Array<{ key: string; label: string }>>(() =>
    getWorkspacePartnerStatuses(dataset?.workspace)
  );
  const [newPartnerStatusLabel, setNewPartnerStatusLabel] = useState('');

  const [shiftsDraft, setShiftsDraft] = useState<AttendanceShift[]>(() =>
    (dataset?.workspace.strategyConfig.shifts ?? []).map((shift) => ({ ...shift, workDays: [...shift.workDays] }))
  );
  const [positionsDraft, setPositionsDraft] = useState<string[]>(() =>
    [...(dataset?.workspace.strategyConfig.positions ?? [])]
  );
  const [newPositionLabel, setNewPositionLabel] = useState('');

  const canManageSettings = can('settings.manage');

  if (!dataset) return null;

  if (modeView === 'reports') {
    return <ReportsPage />;
  }

  if (modeView === 'users') {
    const openEditMember = (m: WorkspaceMember) => {
      setEditingMember(m);
      setMemberRole(m.role);
      setMemberStatus(m.status);
      setMemberTeamName(m.teamName || '');
      setMemberSupervisorId(m.supervisorMemberId || '');
      setMemberCustomPerms(m.customPermissions ?? []);
    };

    const roleDefaults = new Set(ROLE_PERMISSIONS_MAP[memberRole] ?? []);

    return (
      <div className="space-y-6">
        <PageHeader
          title="Utilizadores & Permissões (RBAC)"
          subtitle="Gestão de equipa, hierarquia de supervisão, perfis de acesso e permissões granulares auditadas."
          actions={
            can('users.manage') && (
              <PrimaryButton onClick={() => setInviteOpen(true)}>
                <UserPlus className="h-4 w-4" />
                Convidar Colaborador
              </PrimaryButton>
            )
          }
        />

        <div className="overflow-hidden rounded-xl border border-[#E8EBEF] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E8EBEF] bg-[#F7F8FA] text-xs font-semibold text-[#5E6C84]">
              <tr>
                <th className="px-4 py-3">Colaborador</th>
                <th className="px-4 py-3">Perfil</th>
                <th className="px-4 py-3">Equipa / Supervisor</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Permissões extra</th>
                <th className="px-4 py-3 text-right">Acções</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EBEF]">
              {dataset.members.map((m) => {
                const supervisor = m.supervisorMemberId
                  ? dataset.members.find((sup) => sup.id === m.supervisorMemberId)
                  : undefined;
                return (
                  <tr key={m.id} className="hover:bg-[#F7F8FA]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#172B4D]">{m.fullName}</div>
                      <div className="text-xs text-[#6B778C]">{m.invitedEmail}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[#172B4D]">{ROLE_LABELS[m.role]}</td>
                    <td className="px-4 py-3 text-xs text-[#5E6C84]">
                      <div>{m.teamName || 'Equipa Principal'}</div>
                      {supervisor && <div className="text-[11px] text-[#6B778C]">Sup.: {supervisor.fullName}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-[#5E6C84]">{m.status}</td>
                    <td className="px-4 py-3 text-xs tabular-nums text-[#5E6C84]">
                      {(m.customPermissions ?? []).length} adicionais
                    </td>
                    <td className="px-4 py-3 text-right">
                      {can('users.manage') && (
                        <GhostButton onClick={() => openEditMember(m)}>
                          <Shield className="h-3.5 w-3.5" />
                          Permissões
                        </GhostButton>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <section className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#172B4D]">Registo de Auditoria Recente</h2>
          {dataset.auditLogs.length === 0 ? (
            <p className="text-xs text-[#6B778C]">Sem eventos de auditoria registados nesta sessão.</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {dataset.auditLogs.slice(0, 15).map((log) => (
                <div key={log.id} className="flex items-center justify-between border-b border-[#E8EBEF] pb-2 text-xs">
                  <div>
                    <span className="font-semibold text-[#172B4D]">{log.action}</span> ·{' '}
                    <span className="text-[#5E6C84]">{log.entityType}</span> ·{' '}
                    <span className="text-[#6B778C]">{log.actorEmail}</span>
                  </div>
                  <span className="text-[#6B778C] tabular-nums">{formatDatePT(log.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Modal Convidar */}
        <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Convidar Colaborador">
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              await inviteMember({
                ...inviteForm,
                supervisorMemberId: inviteForm.supervisorMemberId || null,
              });
              setInviteForm({
                fullName: '',
                invitedEmail: '',
                role: 'vendedor',
                teamName: 'Equipa Comercial',
                supervisorMemberId: '',
              });
              setInviteOpen(false);
            }}
          >
            <div>
              <FieldLabel required>Nome completo</FieldLabel>
              <input
                required
                className={inputClassName}
                value={inviteForm.fullName}
                onChange={(e) => setInviteForm({ ...inviteForm, fullName: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel required>Email de acesso</FieldLabel>
              <input
                required
                type="email"
                className={inputClassName}
                value={inviteForm.invitedEmail}
                onChange={(e) => setInviteForm({ ...inviteForm, invitedEmail: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel>Perfil inicial</FieldLabel>
                <select
                  className={inputClassName}
                  value={inviteForm.role}
                  onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value as RoleType })}
                >
                  {Object.entries(ROLE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>Equipa</FieldLabel>
                <input
                  className={inputClassName}
                  value={inviteForm.teamName}
                  onChange={(e) => setInviteForm({ ...inviteForm, teamName: e.target.value })}
                  placeholder="Ex: Equipa Norte, Rede de Parceiros"
                />
              </div>
              <div className="sm:col-span-2">
                <FieldLabel>Supervisor directo (opcional)</FieldLabel>
                <select
                  className={inputClassName}
                  value={inviteForm.supervisorMemberId}
                  onChange={(e) => setInviteForm({ ...inviteForm, supervisorMemberId: e.target.value })}
                >
                  <option value="">Sem supervisor atribuído</option>
                  {dataset.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({ROLE_LABELS[m.role]})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <GhostButton onClick={() => setInviteOpen(false)}>Cancelar</GhostButton>
              <PrimaryButton type="submit">Enviar Convite</PrimaryButton>
            </div>
          </form>
        </Modal>

        {/* Modal Permissões Granulares */}
        <Modal
          open={Boolean(editingMember)}
          onClose={() => setEditingMember(null)}
          title={`Permissões — ${editingMember?.fullName ?? ''}`}
          wide
        >
          {editingMember && (
            <form
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                await updateMember(editingMember.id, {
                  role: memberRole,
                  status: memberStatus,
                  teamName: memberTeamName,
                  supervisorMemberId: memberSupervisorId || null,
                  customPermissions: memberCustomPerms,
                });
                setEditingMember(null);
              }}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel>Perfil principal</FieldLabel>
                  <select
                    className={inputClassName}
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value as RoleType)}
                  >
                    {Object.entries(ROLE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <FieldLabel>Estado da conta</FieldLabel>
                  <select
                    className={inputClassName}
                    value={memberStatus}
                    onChange={(e) => setMemberStatus(e.target.value as WorkspaceMember['status'])}
                  >
                    <option value="ativo">Activo</option>
                    <option value="convidado">Convidado</option>
                    <option value="inativo">Inactivo</option>
                  </select>
                </div>
                <div>
                  <FieldLabel>Equipa</FieldLabel>
                  <input
                    className={inputClassName}
                    value={memberTeamName}
                    onChange={(e) => setMemberTeamName(e.target.value)}
                    placeholder="Ex: Rede de Parceiros"
                  />
                </div>
                <div>
                  <FieldLabel>Supervisor directo</FieldLabel>
                  <select
                    className={inputClassName}
                    value={memberSupervisorId}
                    onChange={(e) => setMemberSupervisorId(e.target.value)}
                  >
                    <option value="">Sem supervisor</option>
                    {dataset.members
                      .filter((m) => m.id !== editingMember.id)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.fullName} ({ROLE_LABELS[m.role]})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <FieldLabel>Permissões granulares (incluídas pelo perfil + adicionais)</FieldLabel>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-64 overflow-y-auto pt-1">
                  {ALL_PERMISSIONS.map((perm) => {
                    const inherited = roleDefaults.has(perm.key);
                    const checked = inherited || memberCustomPerms.includes(perm.key);
                    return (
                      <label
                        key={perm.key}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                          inherited ? 'border-[#E8EBEF] bg-[#F7F8FA] text-[#5E6C84]' : 'border-[#E8EBEF] bg-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={inherited}
                          checked={checked}
                          onChange={() =>
                            setMemberCustomPerms((prev) =>
                              prev.includes(perm.key) ? prev.filter((k) => k !== perm.key) : [...prev, perm.key]
                            )
                          }
                        />
                        <span className="flex-1">{perm.label}</span>
                        <span className="text-[10px] text-[#6B778C]">{inherited ? 'Perfil' : perm.group}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <GhostButton onClick={() => setEditingMember(null)}>Cancelar</GhostButton>
                <PrimaryButton type="submit">Guardar Permissões</PrimaryButton>
              </div>
            </form>
          )}
        </Modal>
      </div>
    );
  }

  // Modo Configurações do Negócio
  const splitList = (val: string) =>
    val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const savedStrategyConfig = dataset.workspace.strategyConfig;

  const saveAttendanceSchedule = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!(scheduleDraft.startTime < scheduleDraft.lunchStartTime && scheduleDraft.lunchStartTime < scheduleDraft.lunchEndTime && scheduleDraft.lunchEndTime < scheduleDraft.endTime) || scheduleDraft.workDays.length === 0) {
      notify('error', 'Confirme a ordem dos horários e seleccione pelo menos um dia de trabalho.');
      return;
    }
    await updateWorkspace({ strategyConfig: { ...savedStrategyConfig, attendanceSchedule: scheduleDraft } });
  };

  const saveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateWorkspace({
      name: wsForm.name,
      sector: wsForm.sector,
      description: wsForm.description,
      location: wsForm.location,
      currency: wsForm.currency,
      phone: wsForm.phone,
      email: wsForm.email,
      website: wsForm.website,
      strategyConfig: { ...savedStrategyConfig, logoDataUrl: wsForm.logoDataUrl },
    });
  };

  const saveAudienceStrategy = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateWorkspace({
      businessAreas: splitList(wsForm.businessAreasText),
      targetAudienceConfig: {
        sectors: splitList(wsForm.sectorsText),
        companySizes: splitList(wsForm.companySizesText),
        decisionRoles: splitList(wsForm.decisionRolesText),
      },
      strategyConfig: {
        ...savedStrategyConfig,
        channels: splitList(wsForm.channelsText),
        stagnationDays: Math.max(1, Number(wsForm.stagnationDays) || 7),
        contactsImportLimit: Math.max(1, Number(wsForm.contactsImportLimit) || 500),
        qualificationNotes: wsForm.qualificationNotes,
      },
    });
  };

  const saveCustomStates = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateWorkspace({
      strategyConfig: {
        ...savedStrategyConfig,
        leadStatuses: leadStatusesDraft.filter((s) => s.key.trim() && s.label.trim()),
        relationshipTypes: relationshipTypesDraft.filter((s) => s.key.trim() && s.label.trim()),
        partnerStatuses: partnerStatusesDraft.filter((s) => s.key.trim() && s.label.trim()),
      },
    });
  };

  const saveTeamConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const invalidShift = shiftsDraft.some((shift) =>
      !shift.name.trim() ||
      !(shift.startTime < shift.lunchStartTime && shift.lunchStartTime < shift.lunchEndTime && shift.lunchEndTime < shift.endTime) ||
      shift.workDays.length === 0
    );
    if (invalidShift) {
      notify('error', 'Cada turno precisa de nome, horários ordenados (entrada < almoço < regresso < saída) e pelo menos um dia de trabalho.');
      return;
    }
    await updateWorkspace({
      strategyConfig: {
        ...savedStrategyConfig,
        shifts: shiftsDraft.map((shift) => ({ ...shift, name: shift.name.trim(), workDays: [...shift.workDays].sort() })),
        positions: positionsDraft.map((position) => position.trim()).filter(Boolean),
      },
    });
  };

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () =>
      setWsForm((prev) => ({ ...prev, logoDataUrl: String(reader.result || '') }));
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configurações"
        subtitle="Identidade da empresa, público-alvo, estados personalizados e pesos do motor de pontuação."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
        <nav
          aria-label="Secções de configurações"
          className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-2.5 lg:overflow-visible lg:pb-0"
        >
          {SETTINGS_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = settingsTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSettingsTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors lg:px-3.5 ${
                  active
                    ? 'border-[#172B4D] bg-[#172B4D] text-white shadow-sm'
                    : 'border-[#E8EBEF] bg-white text-[#5E6C84] hover:border-[#172B4D]/30 hover:text-[#172B4D]'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#F96326]' : ''}`} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{tab.label}</span>
                  <span className={`mt-0.5 hidden truncate text-[11px] lg:block ${active ? 'text-white/70' : 'text-[#6B778C]'}`}>
                    {tab.description}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 space-y-6">
          {settingsTab === 'perfil' && <ProfileSettings />}

          {settingsTab === 'identidade' && (
      /* SECÇÃO 1 — Identidade da Empresa */
      <form
        className="rounded-xl border border-[#E8EBEF] bg-white p-6"
        onSubmit={(e) => void saveIdentity(e)}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8EBEF] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#172B4D]">Identidade da Empresa</h2>
            <p className="mt-0.5 text-xs text-[#5E6C84]">
              Nome, contactos e logótipo usados na aplicação e nos documentos gerados.
            </p>
            {!canManageSettings && (
              <p className="mt-1 text-[11px] text-[#6B778C]">
                Apenas administradores podem editar estas configurações.
              </p>
            )}
          </div>
          {canManageSettings && <PrimaryButton type="submit">Guardar Identidade</PrimaryButton>}
        </div>

        <fieldset
          disabled={!canManageSettings}
          className="m-0 mt-5 grid min-w-0 grid-cols-1 gap-5 border-0 p-0 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div className="flex flex-col gap-3 rounded-lg border border-dashed border-[#E8EBEF] bg-[#F7F8FA] p-4 sm:col-span-2 sm:flex-row sm:items-center lg:col-span-3">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E8EBEF] bg-white">
              {wsForm.logoDataUrl ? (
                <img
                  src={wsForm.logoDataUrl}
                  alt="Logótipo do workspace"
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-[10px] font-bold tracking-wide text-[#6B778C]">LOGO</span>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-xs font-semibold text-[#172B4D]">Logótipo da empresa</p>
              <p className="text-[11px] text-[#6B778C]">
                Imagem PNG ou JPG. Aparece na barra lateral e no cabeçalho dos PDFs de propostas.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E8EBEF] bg-white px-3.5 py-2 text-sm font-medium text-[#252A34] transition-colors hover:bg-[#F7F8FA]">
                  Escolher ficheiro
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    onChange={handleLogoFile}
                  />
                </label>
                {wsForm.logoDataUrl && (
                  <GhostButton onClick={() => setWsForm((prev) => ({ ...prev, logoDataUrl: '' }))}>
                    Remover
                  </GhostButton>
                )}
              </div>
            </div>
          </div>
          <div>
            <FieldLabel required>Nome da empresa / workspace</FieldLabel>
            <input
              required
              className={inputClassName}
              value={wsForm.name}
              onChange={(e) => setWsForm({ ...wsForm, name: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel>Sector principal</FieldLabel>
            <input
              className={inputClassName}
              value={wsForm.sector}
              onChange={(e) => setWsForm({ ...wsForm, sector: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel>Moeda principal</FieldLabel>
            <select
              className={inputClassName}
              value={wsForm.currency}
              onChange={(e) => setWsForm({ ...wsForm, currency: e.target.value })}
            >
              <option value="AOA">AOA (Kwanza)</option>
              <option value="EUR">EUR (Euro)</option>
              <option value="USD">USD (Dólar)</option>
              <option value="BRL">BRL (Real)</option>
            </select>
          </div>
          <div>
            <FieldLabel>Localização</FieldLabel>
            <input
              className={inputClassName}
              value={wsForm.location}
              onChange={(e) => setWsForm({ ...wsForm, location: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel>Telefone</FieldLabel>
            <input
              className={inputClassName}
              value={wsForm.phone}
              onChange={(e) => setWsForm({ ...wsForm, phone: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel>Email comercial</FieldLabel>
            <input
              type="email"
              className={inputClassName}
              value={wsForm.email}
              onChange={(e) => setWsForm({ ...wsForm, email: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel>Website</FieldLabel>
            <input
              type="url"
              className={inputClassName}
              value={wsForm.website}
              onChange={(e) => setWsForm({ ...wsForm, website: e.target.value })}
              placeholder="https://"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <FieldLabel>Descrição do negócio</FieldLabel>
            <textarea
              rows={2}
              className={inputClassName}
              value={wsForm.description}
              onChange={(e) => setWsForm({ ...wsForm, description: e.target.value })}
              placeholder="Apresentação curta da empresa usada em documentos e propostas."
            />
          </div>
        </fieldset>
      </form>
          )}

          {settingsTab === 'estrategia' && (
      /* SECÇÃO 2 — Público-alvo & Estratégia Comercial */
      <form
        className="rounded-xl border border-[#E8EBEF] bg-white p-6"
        onSubmit={(e) => void saveAudienceStrategy(e)}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8EBEF] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#172B4D]">Público-alvo & Estratégia Comercial</h2>
            <p className="mt-0.5 text-xs text-[#5E6C84]">
              Áreas de negócio, segmentos prioritários, canais de prospecção e regras do motor.
            </p>
          </div>
          {canManageSettings && <PrimaryButton type="submit">Guardar Estratégia</PrimaryButton>}
        </div>

        <fieldset
          disabled={!canManageSettings}
          className="m-0 mt-5 grid min-w-0 grid-cols-1 gap-5 border-0 p-0 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div className="sm:col-span-2 lg:col-span-3">
            <FieldLabel>Áreas de negócio (separadas por vírgula)</FieldLabel>
            <input
              className={inputClassName}
              value={wsForm.businessAreasText}
              onChange={(e) => setWsForm({ ...wsForm, businessAreasText: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel>Sectores-alvo prioritários</FieldLabel>
            <input
              className={inputClassName}
              value={wsForm.sectorsText}
              onChange={(e) => setWsForm({ ...wsForm, sectorsText: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel>Dimensão das empresas-alvo</FieldLabel>
            <input
              className={inputClassName}
              value={wsForm.companySizesText}
              onChange={(e) => setWsForm({ ...wsForm, companySizesText: e.target.value })}
              placeholder="Ex: PME, 50-200 colaboradores"
            />
          </div>
          <div>
            <FieldLabel>Cargos decisores-alvo</FieldLabel>
            <input
              className={inputClassName}
              value={wsForm.decisionRolesText}
              onChange={(e) => setWsForm({ ...wsForm, decisionRolesText: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel>Alerta de estagnação (dias sem avanço)</FieldLabel>
            <input
              type="number"
              min="1"
              className={inputClassName}
              value={wsForm.stagnationDays}
              onChange={(e) => setWsForm({ ...wsForm, stagnationDays: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel>Limite de contactos por importação CSV</FieldLabel>
            <input
              type="number"
              min="1"
              className={inputClassName}
              value={wsForm.contactsImportLimit}
              onChange={(e) => setWsForm({ ...wsForm, contactsImportLimit: e.target.value })}
            />
            <p className="mt-1 text-[11px] text-[#6B778C]">
              Máximo de contactos novos criados numa única importação de CSV.
            </p>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <FieldLabel>Canais de prospecção (separados por vírgula)</FieldLabel>
            <input
              className={inputClassName}
              value={wsForm.channelsText}
              onChange={(e) => setWsForm({ ...wsForm, channelsText: e.target.value })}
              placeholder="Ex: WhatsApp, Email, Telefone, LinkedIn, Reunião Presencial"
            />
            <p className="mt-1 text-[11px] text-[#6B778C]">
              Estes canais passam a estar disponíveis ao registar interacções, scripts e campanhas de prospecção.
            </p>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <FieldLabel>Notas de qualificação (briefing do motor)</FieldLabel>
            <textarea
              rows={3}
              className={inputClassName}
              value={wsForm.qualificationNotes}
              onChange={(e) => setWsForm({ ...wsForm, qualificationNotes: e.target.value })}
              placeholder="Contexto que ajuda a avaliar leads (ex: priorizar empresas em expansão, decisor acessível, volume alvo)."
            />
          </div>
        </fieldset>
      </form>
          )}

          {settingsTab === 'estados' && (
      /* SECÇÃO 3 — Estados & Relacionamentos Personalizados */
      <form
        className="rounded-xl border border-[#E8EBEF] bg-white p-6"
        onSubmit={(e) => void saveCustomStates(e)}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8EBEF] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#172B4D]">Estados & Relacionamentos Personalizados</h2>
            <p className="mt-0.5 text-xs text-[#5E6C84]">
              Adapte as designações de leads, tipos de relacionamento e ciclo de vida dos parceiros ao seu processo.
            </p>
          </div>
          {canManageSettings && <PrimaryButton type="submit">Guardar Estados</PrimaryButton>}
        </div>

        <fieldset disabled={!canManageSettings} className="m-0 mt-5 space-y-6 border-0 p-0">
          <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#172B4D]">Estados Personalizados de Leads</h3>
                <p className="text-xs text-[#5E6C84]">
                  Adapte as designações dos estados de qualificação de leads ao processo comercial do workspace.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  placeholder="Novo estado (ex: Em validação técnica)"
                  className="rounded-lg border border-[#E8EBEF] bg-white px-3 py-1.5 text-xs text-[#172B4D] w-56"
                  value={newStatusLabel}
                  onChange={(e) => setNewStatusLabel(e.target.value)}
                />
                <GhostButton
                  onClick={() => {
                    const label = newStatusLabel.trim();
                    if (!label) return;
                    const baseKey = label
                      .toLowerCase()
                      .normalize('NFD')
                      .replace(/[\u0300-\u036f]/g, '')
                      .replace(/[^a-z0-9]+/g, '_')
                      .replace(/^_|_$/g, '') || `estado_${Date.now()}`;
                    const uniqueKey = leadStatusesDraft.some((s) => s.key === baseKey)
                      ? `${baseKey}_${leadStatusesDraft.length + 1}`
                      : baseKey;
                    setLeadStatusesDraft((prev) => [...prev, { key: uniqueKey, label }]);
                    setNewStatusLabel('');
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar Estado
                </GhostButton>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {leadStatusesDraft.map((st, idx) => {
                const locked = st.key === 'novo' || st.key === 'convertido' || st.key === 'perdido';
                return (
                  <div
                    key={st.key}
                    className="flex items-center gap-2 rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] px-3 py-2"
                  >
                    <input
                      aria-label={`Nome do estado ${st.key}`}
                      className="flex-1 rounded border border-[#E8EBEF] bg-white px-2 py-1 text-xs font-medium text-[#172B4D]"
                      value={st.label}
                      onChange={(e) =>
                        setLeadStatusesDraft((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                        )
                      }
                    />
                    {!locked && (
                      <button
                        type="button"
                        aria-label={`Remover estado ${st.label}`}
                        onClick={() =>
                          setLeadStatusesDraft((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded p-1 text-[#5E6C84] hover:bg-white hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#172B4D]">Tipos de Relacionamento Comercial</h3>
                <p className="text-xs text-[#5E6C84]">
                  Adicione ou personalize os relacionamentos que um mesmo contacto pode assumir no CRM (ex: Cliente, Parceiro, Afiliado).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  placeholder="Novo tipo (ex: Afiliado Regional)"
                  className="rounded-lg border border-[#E8EBEF] bg-white px-3 py-1.5 text-xs text-[#172B4D] w-56"
                  value={newRelTypeLabel}
                  onChange={(e) => setNewRelTypeLabel(e.target.value)}
                />
                <GhostButton
                  onClick={() => {
                    const label = newRelTypeLabel.trim();
                    if (!label) return;
                    const baseKey =
                      label
                        .toLowerCase()
                        .normalize('NFD')
                        .replace(/[\u0300-\u036f]/g, '')
                        .replace(/[^a-z0-9]+/g, '_')
                        .replace(/^_|_$/g, '') || `rel_${Date.now()}`;
                    const uniqueKey = relationshipTypesDraft.some((s) => s.key === baseKey)
                      ? `${baseKey}_${relationshipTypesDraft.length + 1}`
                      : baseKey;
                    setRelationshipTypesDraft((prev) => [...prev, { key: uniqueKey, label }]);
                    setNewRelTypeLabel('');
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar Tipo
                </GhostButton>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {relationshipTypesDraft.map((rt, idx) => {
                const locked = ['cliente', 'potencial_cliente', 'parceiro', 'potencial_parceiro', 'fornecedor'].includes(rt.key);
                return (
                  <div
                    key={rt.key}
                    className="flex items-center gap-2 rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] px-3 py-2"
                  >
                    <input
                      aria-label={`Nome do relacionamento ${rt.key}`}
                      className="flex-1 rounded border border-[#E8EBEF] bg-white px-2 py-1 text-xs font-medium text-[#172B4D]"
                      value={rt.label}
                      onChange={(e) =>
                        setRelationshipTypesDraft((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                        )
                      }
                    />
                    {!locked && (
                      <button
                        type="button"
                        aria-label={`Remover relacionamento ${rt.label}`}
                        onClick={() => setRelationshipTypesDraft((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded p-1 text-[#5E6C84] hover:bg-white hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#172B4D]">Estados de Activação de Parceiros</h3>
                <p className="text-xs text-[#5E6C84]">
                  Personalize os estados operacionais do ciclo de vida dos parceiros comerciais.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  placeholder="Novo estado (ex: Certificado Ouro)"
                  className="rounded-lg border border-[#E8EBEF] bg-white px-3 py-1.5 text-xs text-[#172B4D] w-56"
                  value={newPartnerStatusLabel}
                  onChange={(e) => setNewPartnerStatusLabel(e.target.value)}
                />
                <GhostButton
                  onClick={() => {
                    const label = newPartnerStatusLabel.trim();
                    if (!label) return;
                    const baseKey =
                      label
                        .toLowerCase()
                        .normalize('NFD')
                        .replace(/[\u0300-\u036f]/g, '')
                        .replace(/[^a-z0-9]+/g, '_')
                        .replace(/^_|_$/g, '') || `estado_parceiro_${Date.now()}`;
                    const uniqueKey = partnerStatusesDraft.some((s) => s.key === baseKey)
                      ? `${baseKey}_${partnerStatusesDraft.length + 1}`
                      : baseKey;
                    setPartnerStatusesDraft((prev) => [...prev, { key: uniqueKey, label }]);
                    setNewPartnerStatusLabel('');
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar Estado
                </GhostButton>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {partnerStatusesDraft.map((ps, idx) => {
                const locked = ['pendente', 'registado', 'contactado', 'activo', 'inactivo'].includes(ps.key);
                return (
                  <div
                    key={ps.key}
                    className="flex items-center gap-2 rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] px-3 py-2"
                  >
                    <input
                      aria-label={`Nome do estado de parceiro ${ps.key}`}
                      className="flex-1 rounded border border-[#E8EBEF] bg-white px-2 py-1 text-xs font-medium text-[#172B4D]"
                      value={ps.label}
                      onChange={(e) =>
                        setPartnerStatusesDraft((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                        )
                      }
                    />
                    {!locked && (
                      <button
                        type="button"
                        aria-label={`Remover estado de parceiro ${ps.label}`}
                        onClick={() => setPartnerStatusesDraft((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded p-1 text-[#5E6C84] hover:bg-white hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </fieldset>
      </form>
          )}

          {settingsTab === 'horarios' && (
            <form className="rounded-xl border border-[#E8EBEF] bg-white p-6 space-y-5" onSubmit={(event) => void saveAttendanceSchedule(event)}>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8EBEF] pb-4">
                <div><h2 className="text-base font-bold text-[#172B4D]">Horário de trabalho</h2><p className="mt-1 text-xs text-[#5E6C84]">Este horário aplica-se aos colaboradores deste espaço de trabalho.</p></div>
                {can('attendance.manage') && <PrimaryButton type="submit">Guardar horário</PrimaryButton>}
              </div>
              <fieldset disabled={!can('attendance.manage')} className="grid gap-4 border-0 p-0 sm:grid-cols-2 lg:grid-cols-4">
                {([
                  ['startTime', 'Entrada prevista'], ['lunchStartTime', 'Início do almoço'], ['lunchEndTime', 'Fim do almoço'], ['endTime', 'Saída prevista'],
                ] as const).map(([key, label]) => <div key={key}><FieldLabel>{label}</FieldLabel><input type="time" required className={inputClassName} value={scheduleDraft[key]} onChange={(event) => setScheduleDraft((prev) => ({ ...prev, [key]: event.target.value }))} /></div>)}
              </fieldset>
              <div><FieldLabel>Dias de trabalho</FieldLabel><div className="mt-2 flex flex-wrap gap-2">{['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'].map((day, index) => <label key={day} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${scheduleDraft.workDays.includes(index) ? 'border-[#315AA6] bg-[#EFF6FF] text-[#1E3A8A]' : 'border-[#E8EBEF] bg-white text-[#5E6C84]'}`}><input type="checkbox" disabled={!can('attendance.manage')} checked={scheduleDraft.workDays.includes(index)} onChange={(event) => setScheduleDraft((prev) => ({ ...prev, workDays: event.target.checked ? [...prev.workDays, index].sort() : prev.workDays.filter((value) => value !== index) }))} />{day}</label>)}</div></div>
              {!can('attendance.manage') && <p className="text-xs text-[#6B778C]">Apenas um administrador pode alterar este horário.</p>}
            </form>
          )}

          {settingsTab === 'turnos' && (
            <form className="rounded-xl border border-[#E8EBEF] bg-white p-6 space-y-6" onSubmit={(event) => void saveTeamConfig(event)}>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8EBEF] pb-4">
                <div><h2 className="text-base font-bold text-[#172B4D]">Turnos & Cargos</h2><p className="mt-1 text-xs text-[#5E6C84]">Defina os turnos de trabalho disponíveis e os cargos da equipa. Os turnos podem ser atribuídos a cada colaborador no módulo Equipe.</p></div>
                {canManageSettings && <PrimaryButton type="submit">Guardar Turnos & Cargos</PrimaryButton>}
              </div>
              <fieldset disabled={!canManageSettings} className="space-y-6 border-0 p-0">
                <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#172B4D]">Turnos de trabalho</h3>
                      <p className="text-xs text-[#5E6C84]">Cada turno tem nome, horários e dias de trabalho próprios.</p>
                    </div>
                    <GhostButton
                      onClick={() => setShiftsDraft((prev) => [...prev, {
                        id: `turno_${Date.now()}_${prev.length}`,
                        name: '',
                        startTime: '08:00', lunchStartTime: '12:00', lunchEndTime: '13:00', endTime: '17:00',
                        workDays: [1, 2, 3, 4, 5],
                      }])}
                    >
                      <Plus className="h-3.5 w-3.5" />Adicionar turno
                    </GhostButton>
                  </div>
                  {shiftsDraft.length === 0 && <p className="text-xs text-[#6B778C]">Sem turnos configurados. O horário geral de trabalho continua a aplicar-se a quem não tiver turno atribuído.</p>}
                  {shiftsDraft.map((shift, index) => (
                    <div key={shift.id} className="rounded-lg border border-[#E8EBEF] bg-white p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <input
                          aria-label={`Nome do turno ${index + 1}`}
                          placeholder="Nome do turno (ex: Turno da manhã)"
                          className="flex-1 rounded-lg border border-[#E8EBEF] bg-white px-3 py-1.5 text-sm font-medium text-[#172B4D]"
                          value={shift.name}
                          onChange={(event) => setShiftsDraft((prev) => prev.map((item, i) => i === index ? { ...item, name: event.target.value } : item))}
                        />
                        <button
                          type="button"
                          aria-label={`Remover turno ${shift.name || index + 1}`}
                          onClick={() => setShiftsDraft((prev) => prev.filter((_, i) => i !== index))}
                          className="rounded p-1.5 text-[#5E6C84] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {([
                          ['startTime', 'Entrada'], ['lunchStartTime', 'Início do almoço'], ['lunchEndTime', 'Fim do almoço'], ['endTime', 'Saída'],
                        ] as const).map(([key, label]) => (
                          <div key={key}><FieldLabel>{label}</FieldLabel><input type="time" required className={inputClassName} value={shift[key]} onChange={(event) => setShiftsDraft((prev) => prev.map((item, i) => i === index ? { ...item, [key]: event.target.value } : item))} /></div>
                        ))}
                      </div>
                      <div>
                        <FieldLabel>Dias de trabalho</FieldLabel>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((day, dayIndex) => (
                            <label key={day} className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] ${shift.workDays.includes(dayIndex) ? 'border-[#315AA6] bg-[#EFF6FF] text-[#1E3A8A]' : 'border-[#E8EBEF] bg-white text-[#5E6C84]'}`}>
                              <input
                                type="checkbox"
                                checked={shift.workDays.includes(dayIndex)}
                                onChange={(event) => setShiftsDraft((prev) => prev.map((item, i) => i === index ? { ...item, workDays: event.target.checked ? [...item.workDays, dayIndex].sort() : item.workDays.filter((value) => value !== dayIndex) } : item))}
                              />
                              {day}
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#172B4D]">Cargos da equipa</h3>
                    <p className="text-xs text-[#5E6C84]">Lista de cargos usada ao registar colaboradores no módulo Equipe (ex: Vendedor, Supervisor, Operário).</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      placeholder="Novo cargo (ex: Supervisor de turno)"
                      className="w-64 rounded-lg border border-[#E8EBEF] bg-white px-3 py-1.5 text-xs text-[#172B4D]"
                      value={newPositionLabel}
                      onChange={(event) => setNewPositionLabel(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          const label = newPositionLabel.trim();
                          if (label && !positionsDraft.includes(label)) setPositionsDraft((prev) => [...prev, label]);
                          setNewPositionLabel('');
                        }
                      }}
                    />
                    <GhostButton
                      onClick={() => {
                        const label = newPositionLabel.trim();
                        if (!label) return;
                        if (!positionsDraft.includes(label)) setPositionsDraft((prev) => [...prev, label]);
                        setNewPositionLabel('');
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />Adicionar cargo
                    </GhostButton>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {positionsDraft.length === 0 && <p className="text-xs text-[#6B778C]">Sem cargos configurados.</p>}
                    {positionsDraft.map((position) => (
                      <span key={position} className="inline-flex items-center gap-1.5 rounded-full border border-[#E8EBEF] bg-white px-3 py-1 text-xs font-medium text-[#172B4D]">
                        {position}
                        <button
                          type="button"
                          aria-label={`Remover cargo ${position}`}
                          onClick={() => setPositionsDraft((prev) => prev.filter((item) => item !== position))}
                          className="rounded-full p-0.5 text-[#5E6C84] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </fieldset>
            </form>
          )}

        </div>
      </div>
    </div>
  );
}
