import React, { useState } from 'react';
import { BarChart3, CheckSquare, LayoutDashboard, Menu, Users } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { Modal } from '../ui/Primitives';
import { NAV_GROUPS } from './Sidebar';
import type { AppModuleId, PermissionKey } from '../../types/crm';

interface BottomTab {
  id: AppModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: PermissionKey;
}

/** Destinos prioritários para uso em movimento — o resto fica em "Mais". */
const PRIMARY_TABS: BottomTab[] = [
  { id: 'dashboard', label: 'Painel', icon: LayoutDashboard },
  { id: 'contacts', label: 'Contactos', icon: Users, permission: 'contacts.view' },
  { id: 'tasks', label: 'Tarefas', icon: CheckSquare, permission: 'contacts.view' },
  { id: 'sales', label: 'Vendas', icon: BarChart3, permission: 'sales.view' },
];

/**
 * Navegação inferior para ecrãs < 1024px. Substitui o sidebar em mobile e
 * mantém a filtragem por permissões (RBAC) igual ao menu lateral.
 */
export function BottomNav() {
  const { activeModule, setActiveModule, setSelectedContactId, can } = useCRM();
  const [moreOpen, setMoreOpen] = useState(false);

  const tabs = PRIMARY_TABS.filter((tab) => !tab.permission || can(tab.permission));
  const isMoreActive = !tabs.some((tab) => tab.id === activeModule);

  const goTo = (id: AppModuleId) => {
    setSelectedContactId(null);
    setActiveModule(id);
    setMoreOpen(false);
  };

  return (
    <>
      <nav
        aria-label="Navegação principal (mobile)"
        className="flex shrink-0 items-stretch border-t border-[#E8EBEF] bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeModule === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => goTo(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-2.5 transition-colors"
            >
              <span
                className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'bg-[#FFF1E8]' : 'bg-transparent'
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${isActive ? 'text-[#F96326]' : 'text-[#8993A4]'}`}
                />
              </span>
              <span
                className={`w-full truncate text-center text-[10px] leading-tight ${
                  isActive ? 'font-bold text-[#172B4D]' : 'font-medium text-[#8993A4]'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          aria-haspopup="dialog"
          aria-current={isMoreActive ? 'page' : undefined}
          className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-2.5 transition-colors"
        >
          <span
            className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
              isMoreActive ? 'bg-[#FFF1E8]' : 'bg-transparent'
            }`}
          >
            <Menu
              className={`h-5 w-5 ${isMoreActive ? 'text-[#F96326]' : 'text-[#8993A4]'}`}
            />
          </span>
          <span
            className={`w-full truncate text-center text-[10px] leading-tight ${
              isMoreActive ? 'font-bold text-[#172B4D]' : 'font-medium text-[#8993A4]'
            }`}
          >
            Mais
          </span>
        </button>
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="Todos os módulos">
        <div className="space-y-4">
          {NAV_GROUPS.map((group) => {
            const visible = group.items.filter((item) => !item.permission || can(item.permission));
            if (visible.length === 0) return null;
            return (
              <div key={group.id}>
                <p className="mb-1.5 px-1 text-[11px] font-semibold tracking-wider text-[#6B778C]">
                  {group.label}
                </p>
                <ul className="space-y-1">
                  {visible.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeModule === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => goTo(item.id)}
                          aria-current={isActive ? 'page' : undefined}
                          className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors ${
                            isActive ? 'bg-[#172B4D] text-white' : 'bg-[#F7F8FA] text-[#172B4D]'
                          }`}
                        >
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              isActive ? 'bg-white/15 text-[#F96326]' : 'bg-white text-[#5E6C84]'
                            }`}
                          >
                            <Icon className="h-4.5 w-4.5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{item.label}</span>
                            <span
                              className={`block truncate text-[11px] ${
                                isActive ? 'text-white/70' : 'text-[#8993A4]'
                              }`}
                            >
                              {item.summary}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </Modal>
    </>
  );
}
