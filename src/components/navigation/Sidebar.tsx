import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BellRing,
  Calendar,
  CheckSquare,
  Clock3,
  ChevronDown,
  ChevronRight,
  Handshake,
  HelpCircle,
  History,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  MessageSquareText,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { ROLE_LABELS } from '../../lib/rbac';
import type { AppModuleId, PermissionKey } from '../../types/crm';

interface NavItem {
  id: AppModuleId;
  label: string;
  summary: string;
  permission?: PermissionKey;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    label: 'Visão Geral',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        summary: 'Indicadores comerciais em tempo real, prioridades do motor nativo e gráficos de evolução.',
        icon: LayoutDashboard,
      },
    ],
  },
  {
    id: 'market',
    label: 'Mercado',
    items: [
      {
        id: 'contacts',
        label: 'Contactos',
        summary: 'Base de pessoas e decisores com importação CSV, exportação Excel e ficha 360°.',
        permission: 'contacts.view',
        icon: Users,
      },
      {
        id: 'partners',
        label: 'Clube de Parceiros',
        summary: 'Acompanhamento da jornada do parceiro, das indicações, vendas originadas e comissões apuradas.',
        permission: 'partners.view',
        icon: Handshake,
      },
    ],
  },
  {
    id: 'intelligence',
    label: 'Inteligência Comercial',
    items: [
      {
        id: 'intelligence',
        label: 'Centro de Inteligência',
        summary: 'Visão unificada dos 5 motores nativos: scoring, padrões, personas, recomendações e aprendizagem.',
        permission: 'intelligence.view',
        icon: Lightbulb,
      },
      {
        id: 'market_analysis',
        label: 'Análise de mercado',
        summary: 'Estatísticas de conversão por sector, origem, produtos vendidos e objecções com guarda de amostra.',
        permission: 'intelligence.view',
        icon: TrendingUp,
      },
      {
        id: 'recommendations',
        label: 'Recomendações',
        summary: 'Fila de prioridades comerciais geradas automaticamente com registo de resultado obtido.',
        permission: 'intelligence.view',
        icon: BellRing,
      },
    ],
  },
  {
    id: 'sales',
    label: 'Vendas',
    items: [
      {
        id: 'sales',
        label: 'Vendas',
        summary: 'Registo de vendas fechadas, pagamentos parciais e controlo de saldo em dívida.',
        permission: 'sales.view',
        icon: BarChart3,
      },
      {
        id: 'goals',
        label: 'Metas e Desempenho',
        summary: 'Objectivos individuais, de equipa e da rede de parceiros com progresso calculado automaticamente.',
        permission: 'goals.view',
        icon: Trophy,
      },
    ],
  },
  {
    id: 'communication',
    label: 'Comunicação',
    items: [
      {
        id: 'scripts',
        label: 'Scripts comerciais',
        summary: 'Biblioteca versionada de abordagens por canal e persona com taxa de eficácia.',
        permission: 'intelligence.view',
        icon: MessageSquareText,
      },
      {
        id: 'objections',
        label: 'Gestão de objecções',
        summary: 'Respostas estruturadas e perguntas de diagnóstico para superar bloqueios na negociação.',
        permission: 'intelligence.view',
        icon: ShieldAlert,
      },
      {
        id: 'interactions',
        label: 'Histórico de interacções',
        summary: 'Registo cronológico de chamadas, mensagens e reuniões com desfecho comercial.',
        permission: 'contacts.view',
        icon: History,
      },
    ],
  },
  {
    id: 'operations',
    label: 'Operações',
    items: [
      {
        id: 'tasks',
        label: 'Tarefas',
        summary: 'Acções diárias de seguimento filtráveis por Hoje, Próximos dias e Atrasadas.',
        permission: 'contacts.view',
        icon: CheckSquare,
      },
      {
        id: 'attendance',
        label: 'Assiduidade',
        summary: 'Registo de entrada, almoço, regresso e saída com cálculo de horas trabalhadas.',
        permission: 'attendance.view',
        icon: Clock3,
      },
      {
        id: 'team',
        label: 'Equipe',
        summary: 'Colaboradores da equipa, turnos, cargos e acompanhamento de tarefas e assiduidade.',
        permission: 'team.view_results',
        icon: Users,
      },
      {
        id: 'calendar',
        label: 'Agenda',
        summary: 'Calendário mensal para consultar e agendar compromissos comerciais por dia.',
        permission: 'contacts.view',
        icon: Calendar,
      },
      {
        id: 'products',
        label: 'Produtos e serviços',
        summary: 'Catálogo multi-área com preços, custos, margens e condições comerciais.',
        permission: 'sales.view',
        icon: Package,
      },
    ],
  },
  {
    id: 'admin',
    label: 'Administração',
    items: [
      {
        id: 'reports',
        label: 'Relatórios',
        summary: 'Desempenho por período, equipa e campanhas com exportação para Excel.',
        permission: 'reports.view',
        icon: BarChart3,
      },
      {
        id: 'users',
        label: 'Utilizadores',
        summary: 'Gestão de colaboradores, perfis RBAC, permissões granulares e registo de auditoria.',
        permission: 'users.manage',
        icon: ShieldCheck,
      },
      {
        id: 'settings',
        label: 'Configurações',
        summary: 'Perfil empresarial, áreas de negócio e moeda.',
        permission: 'settings.manage',
        icon: Settings,
      },
      {
        id: 'help',
        label: 'Ajuda',
        summary: 'Pesquise dúvidas e consulte guias práticos sobre como usar cada módulo do sistema.',
        icon: HelpCircle,
      },
    ],
  },
];

export const MODULE_META: Record<AppModuleId, { group: string; title: string }> = NAV_GROUPS.reduce(
  (acc, g) => {
    for (const item of g.items) {
      acc[item.id] = { group: g.label, title: item.label };
    }
    return acc;
  },
  {} as Record<AppModuleId, { group: string; title: string }>
);

export function Sidebar({
  mobileOpen,
  onCloseMobile,
  onOpenProfileModal,
  collapsed,
  onCollapsedChange,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenProfileModal: () => void;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}) {
  const { activeModule, setActiveModule, setSelectedContactId, dataset, user, exitSession, can } = useCRM();
  const logoUrl = dataset?.workspace.strategyConfig.logoDataUrl || '';
  const profileName = String(user?.user_metadata['full_name'] || dataset?.currentMember.fullName || 'Utilizador');
  const profileAvatar = typeof user?.user_metadata['avatar_url'] === 'string'
    ? user.user_metadata['avatar_url']
    : '';
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia('(min-width: 1024px)').matches
  );
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [hoveredItem, setHoveredItem] = useState<{
    label: string;
    summary: string;
    top: number;
    left: number;
  } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const rail = collapsed && isDesktop;

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSelect = (id: AppModuleId) => {
    setSelectedContactId(null);
    setActiveModule(id);
    setHoveredItem(null);
    onCloseMobile();
  };

  const showHoverSummary = (e: React.MouseEvent<HTMLButtonElement> | React.FocusEvent<HTMLButtonElement>, item: NavItem) => {
    // Em touch/mobile não há hover — o resumo do módulo fica para o drawer.
    if (!isDesktop) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clampedTop = Math.min(Math.max(12, rect.top - 4), window.innerHeight - 110);
    setHoveredItem({
      label: item.label,
      summary: item.summary,
      top: clampedTop,
      left: rect.right + 10,
    });
  };

  const content = (
    <aside
      aria-label="Navegação principal"
      className={`flex h-full flex-col border-r border-[#E8EBEF] bg-white transition-[width] duration-200 ease-in-out ${
        rail ? 'w-[76px]' : 'w-[264px]'
      }`}
    >
      <div
        className={`flex h-16 shrink-0 items-center border-b border-[#E8EBEF] ${
          rail ? 'justify-center px-2' : 'justify-between px-5'
        }`}
      >
        {rail ? (
          <div className="group relative">
            <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-[#172B4D] text-xs font-bold text-white transition-opacity duration-150 group-hover:opacity-0">
              {logoUrl ? (
                <img src={logoUrl} alt="" className="h-full w-full object-contain" />
              ) : (
                'SCI'
              )}
            </div>
            <button
              type="button"
              onClick={() => onCollapsedChange(false)}
              aria-label="Expandir menu"
              title="Expandir menu"
              className="absolute inset-0 flex items-center justify-center rounded-lg bg-[#172B4D] text-white opacity-0 transition-opacity duration-150 hover:bg-[#1d3a66] group-hover:opacity-100"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#172B4D] text-xs font-bold text-white">
                {logoUrl ? (
                  <img src={logoUrl} alt="" className="h-full w-full object-contain" />
                ) : (
                  'SCI'
                )}
              </div>
              <span className="truncate text-sm font-bold tracking-tight text-[#172B4D]">
                CRM Inteligente
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onCollapsedChange(true)}
                aria-label="Minimizar menu"
                title="Minimizar menu"
                className="hidden rounded-lg p-1.5 text-[#5E6C84] hover:bg-[#F7F8FA] hover:text-[#172B4D] lg:block"
              >
                <PanelLeftClose className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Fechar menu"
                className="rounded-lg p-1.5 text-[#5E6C84] hover:bg-[#F7F8FA] lg:hidden"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </>
        )}
      </div>

      <nav className={`flex-1 space-y-4 overflow-y-auto py-4 ${rail ? 'px-2' : 'px-3'}`}>
        {NAV_GROUPS.map((group) => {
          const isCollapsed = Boolean(collapsedGroups[group.id]);
          return (
            <div key={group.id}>
              {rail ? (
                <div className="mx-1 my-1.5 border-t border-[#E8EBEF]" />
              ) : (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={!isCollapsed}
                  className="flex w-full items-center justify-between px-2.5 py-1 text-[11px] font-semibold tracking-wider text-[#6B778C] hover:text-[#172B4D]"
                >
                  <span>{group.label}</span>
                  {isCollapsed ? (
                    <ChevronRight className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
              {(rail || !isCollapsed) && (
                <ul className="mt-1 space-y-0.5">
                  {group.items
                    .filter((item) => !item.permission || can(item.permission))
                    .map((item) => {
                      const Icon = item.icon;
                      const isActive = activeModule === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => handleSelect(item.id)}
                          onMouseEnter={(e) => showHoverSummary(e, item)}
                          onMouseLeave={() => setHoveredItem(null)}
                          onFocus={(e) => showHoverSummary(e, item)}
                          onBlur={() => setHoveredItem(null)}
                          aria-label={rail ? item.label : undefined}
                          title={rail ? item.label : undefined}
                          aria-current={isActive ? 'page' : undefined}
                          className={`flex w-full items-center rounded-lg py-2 text-left text-[13px] font-medium transition-colors whitespace-nowrap ${
                            rail ? 'justify-center px-0' : 'gap-2.5 px-2.5'
                          } ${
                            isActive
                              ? 'bg-[#172B4D] text-white'
                              : 'text-[#252A34] hover:bg-[#F7F8FA] hover:text-[#172B4D]'
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-[#F96326]' : 'text-[#5E6C84]'
                            }`}
                          />
                          {!rail && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      <div className={`shrink-0 space-y-1.5 border-t border-[#E8EBEF] bg-[#F7F8FA] ${rail ? 'p-2' : 'p-3'}`}>
        <button
          type="button"
          onClick={onOpenProfileModal}
          className={`flex w-full items-center rounded-lg py-2 text-left hover:bg-white transition-colors ${
            rail ? 'justify-center px-0' : 'gap-2.5 px-2.5'
          }`}
        >
          <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#172B4D] text-xs font-semibold text-white shrink-0">
            {profileAvatar ? (
              <img src={profileAvatar} alt="" className="h-full w-full object-cover" />
            ) : profileName.slice(0, 2).toUpperCase()}
          </div>
          {!rail && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#172B4D]">
                {profileName}
              </p>
              <p className="truncate text-[11px] text-[#5E6C84]">
                {dataset?.currentMember ? ROLE_LABELS[dataset.currentMember.role] : ''}
              </p>
            </div>
          )}
        </button>
        <div className={`flex items-center gap-1 ${rail ? 'flex-col' : ''}`}>
          <button
            type="button"
            onClick={() => handleSelect('settings')}
            title={rail ? 'Preferências' : undefined}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium text-[#5E6C84] hover:bg-white hover:text-[#172B4D] ${
              rail ? 'w-full px-0' : 'flex-1 px-2'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            {!rail && <span>Preferências</span>}
          </button>
          <button
            type="button"
            onClick={() => void exitSession()}
            title={rail ? 'Sair' : undefined}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium text-[#5E6C84] hover:bg-white hover:text-[#DC2626] ${
              rail ? 'w-full px-0' : 'flex-1 px-2'
            }`}
          >
            <LogOut className="h-3.5 w-3.5" />
            {!rail && <span>Sair</span>}
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block lg:h-screen lg:shrink-0">{content}</div>
      {hoveredItem && (
        <div
          role="tooltip"
          style={{ top: hoveredItem.top, left: hoveredItem.left }}
          className="pointer-events-none fixed z-50 hidden w-64 rounded-xl border border-[#E8EBEF] bg-[#172B4D] p-3 text-white shadow-md lg:block"
        >
          <p className="text-xs font-bold text-[#F96326]">{hoveredItem.label}</p>
          <p className="mt-1 text-xs leading-relaxed text-white/90">{hoveredItem.summary}</p>
        </div>
      )}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#172B4D]/40" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
