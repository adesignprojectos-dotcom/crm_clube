import type { PermissionKey, RoleType, WorkspaceMember } from '../types/crm';

export const ALL_PERMISSIONS: Array<{ key: PermissionKey; label: string; group: string }> = [
  { key: 'contacts.view', label: 'Consultar contactos e empresas', group: 'Mercado' },
  { key: 'contacts.create', label: 'Criar contactos e empresas', group: 'Mercado' },
  { key: 'contacts.edit', label: 'Editar contactos, empresas e leads', group: 'Mercado' },
  { key: 'intelligence.view', label: 'Consultar inteligência comercial', group: 'Mercado' },
  { key: 'intelligence.manage', label: 'Executar inteligência e tratar recomendações', group: 'Mercado' },
  { key: 'contacts.delete', label: 'Eliminar ou arquivar registos', group: 'Mercado' },
  { key: 'partners.view', label: 'Consultar parceiros e rede comercial', group: 'Parceiros e Rede' },
  { key: 'partners.manage', label: 'Gerir recrutamento, activação e parceiros', group: 'Parceiros e Rede' },
  { key: 'referrals.manage', label: 'Registar e acompanhar indicações de clientes', group: 'Parceiros e Rede' },
  { key: 'sales.view', label: 'Consultar vendas e pagamentos', group: 'Vendas' },
  { key: 'sales.manage', label: 'Registar vendas e pagamentos', group: 'Vendas' },
  { key: 'goals.view', label: 'Consultar metas comerciais e da rede', group: 'Metas e Equipa' },
  { key: 'goals.manage', label: 'Definir e editar metas individuais e colectivas', group: 'Metas e Equipa' },
  { key: 'team.view_results', label: 'Acompanhar resultados de equipa e colaboradores', group: 'Metas e Equipa' },
  { key: 'reports.view', label: 'Consultar e exportar relatórios', group: 'Administração' },
  { key: 'partnerReports.review', label: 'Aprovar ou devolver relatórios de parceiros', group: 'Administração' },
  { key: 'users.manage', label: 'Gerir utilizadores e permissões', group: 'Administração' },
  { key: 'settings.manage', label: 'Alterar configurações do negócio', group: 'Administração' },
  { key: 'attendance.view', label: 'Consultar registos de assiduidade próprios', group: 'Equipa' },
  { key: 'attendance.manage', label: 'Configurar horários de trabalho', group: 'Equipa' },
];

export const ROLE_PERMISSIONS_MAP: Record<RoleType, PermissionKey[]> = {
  administrador: ALL_PERMISSIONS.map((p) => p.key),
  coordenador_comercial: [
    'contacts.view',
    'contacts.create',
    'contacts.edit',
    'contacts.delete',
    'partners.view',
    'partners.manage',
    'referrals.manage',
    'sales.view',
    'sales.manage',
    'goals.view',
    'goals.manage',
    'team.view_results',
    'reports.view',
    'partnerReports.review',
    'intelligence.view',
    'intelligence.manage',
    'attendance.view',
  ],
  gestor_comercial: [
    'contacts.view',
    'contacts.create',
    'contacts.edit',
    'contacts.delete',
    'partners.view',
    'partners.manage',
    'referrals.manage',
    'sales.view',
    'sales.manage',
    'goals.view',
    'goals.manage',
    'team.view_results',
    'reports.view',
    'partnerReports.review',
    'intelligence.view',
    'intelligence.manage',
    'attendance.view',
  ],
  coordenador_parceiros: [
    'contacts.view',
    'contacts.create',
    'contacts.edit',
    'partners.view',
    'partners.manage',
    'referrals.manage',
    'sales.view',
    'goals.view',
    'goals.manage',
    'team.view_results',
    'reports.view',
    'partnerReports.review',
    'intelligence.view',
    'intelligence.manage',
    'attendance.view',
  ],
  gestor_equipa: [
    'contacts.view',
    'contacts.create',
    'contacts.edit',
    'partners.view',
    'referrals.manage',
    'sales.view',
    'sales.manage',
    'goals.view',
    'goals.manage',
    'team.view_results',
    'reports.view',
    'partnerReports.review',
    'intelligence.view',
    'intelligence.manage',
    'attendance.view',
  ],
  vendedor: [
    'contacts.view',
    'contacts.create',
    'contacts.edit',
    'partners.view',
    'referrals.manage',
    'sales.view',
    'sales.manage',
    'goals.view',
    'attendance.view',
    'intelligence.view',
  ],
  assistente: [
    'contacts.view',
    'contacts.create',
    'contacts.edit',
    'sales.view',
    'goals.view',
    'attendance.view',
    'intelligence.view',
  ],
};

export const ROLE_LABELS: Record<RoleType, string> = {
  administrador: 'Administrador',
  coordenador_comercial: 'Coordenador Comercial',
  gestor_comercial: 'Gestor Comercial',
  coordenador_parceiros: 'Coordenador de Parceiros',
  gestor_equipa: 'Gestor de Equipa',
  vendedor: 'Vendedor',
  assistente: 'Assistente',
};

export function isPermissionKey(value: unknown): value is PermissionKey {
  return typeof value === 'string' && ALL_PERMISSIONS.some((permission) => permission.key === value);
}

export function isRoleType(value: unknown): value is RoleType {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS_MAP, value);
}

export function isMemberStatus(value: unknown): value is WorkspaceMember['status'] {
  return value === 'ativo' || value === 'convidado' || value === 'inativo';
}

export function wouldRemoveLastActiveAdministrator(input: {
  activeAdministratorCount: number;
  targetIsActiveAdministrator: boolean;
  nextRole: RoleType;
  nextStatus: WorkspaceMember['status'];
}): boolean {
  return input.targetIsActiveAdministrator && input.activeAdministratorCount <= 1 &&
    (input.nextRole !== 'administrador' || input.nextStatus !== 'ativo');
}

export function getEffectivePermissions(member: Pick<WorkspaceMember, 'role' | 'customPermissions' | 'status'>): Set<PermissionKey> {
  if (member.status === 'inativo') {
    return new Set();
  }
  const base = ROLE_PERMISSIONS_MAP[member.role] ?? [];
  const custom = Array.isArray(member.customPermissions) ? member.customPermissions.filter(isPermissionKey) : [];
  return new Set<PermissionKey>([...base, ...custom]);
}

export function hasPermission(
  member: Pick<WorkspaceMember, 'role' | 'customPermissions' | 'status'> | null | undefined,
  permission: PermissionKey
): boolean {
  if (!member) return false;
  return getEffectivePermissions(member).has(permission);
}
