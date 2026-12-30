import React from 'react';
import {
  LayoutGrid,
  CalendarRange,
  CheckCircle2,
  CalendarDays,
  Target,
  WalletCards,
  Heart,
  FileText,
  Sparkles,
  Settings,
  HelpCircle,
  ChevronRight,
  X,
} from 'lucide-react';
import { NavPage, UserProfile } from '../types/novanest';
import { NovaNestLogo, PersonAvatar } from './Icons';

interface SidebarProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  openTasksCount: number;
  profile: UserProfile;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const PRIMARY_NAV: { id: NavPage; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'planner', label: 'Planner', icon: CalendarRange },
  { id: 'tasks', label: 'Tasks', icon: CheckCircle2 },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'finance', label: 'Finance', icon: WalletCards },
  { id: 'wellness', label: 'Wellness', icon: Heart },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'assistant', label: 'AI Assistant', icon: Sparkles },
];

export function Sidebar({
  activePage,
  onNavigate,
  openTasksCount,
  profile,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (page: NavPage) => {
    onNavigate(page);
    onCloseMobile();
  };

  const sidebarBody = (
    <div className="flex flex-col h-full bg-white border-r border-[#F0F1F8] w-[224px] lg:w-[200px] xl:w-[224px] shrink-0 select-none">
      {/* Brand header */}
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5250E4] rounded-lg"
        >
          <NovaNestLogo className="w-[30px] h-[30px] shrink-0" />
          <span className="text-[18px] font-bold tracking-[-0.025em] text-[#171A2B]">NovaNest</span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-[#6E7387] hover:bg-[#F3F4FA]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary navigation */}
      <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto" aria-label="Main navigation">
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[10px] text-[14px] transition-all duration-150 cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5250E4] ${
                isActive
                  ? 'bg-[#E9E7FC] text-[#5250E4] font-semibold'
                  : 'text-[#3F4358] font-medium hover:bg-[#F5F6FB] hover:text-[#171A2B]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-[#5250E4]' : 'text-[#5A5F75]'
                  }`}
                />
                <span>{item.label}</span>
              </span>
              {item.id === 'tasks' && openTasksCount > 0 && (
                <span
                  className={`text-[11.5px] font-semibold tabular-nums px-2 py-0.5 rounded-full ${
                    isActive
                      ? 'bg-[#5250E4] text-white'
                      : 'bg-[#ECEAFD] text-[#5250E4]'
                  }`}
                >
                  {openTasksCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Secondary utility links */}
      <div className="px-3 pb-3 pt-2 space-y-1">
        <button
          type="button"
          onClick={() => handleSelect('settings')}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] transition-colors cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5250E4] ${
            activePage === 'settings'
              ? 'bg-[#ECEAFD] text-[#5250E4] font-semibold'
              : 'text-[#42465B] font-medium hover:bg-[#F5F6FB] hover:text-[#171A2B]'
          }`}
        >
          <Settings className="w-[18px] h-[18px] shrink-0 text-[#5A5F75]" />
          <span>Settings</span>
        </button>
        <button
          type="button"
          onClick={() => handleSelect('help')}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] transition-colors cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5250E4] ${
            activePage === 'help'
              ? 'bg-[#ECEAFD] text-[#5250E4] font-semibold'
              : 'text-[#42465B] font-medium hover:bg-[#F5F6FB] hover:text-[#171A2B]'
          }`}
        >
          <HelpCircle className="w-[18px] h-[18px] shrink-0 text-[#5A5F75]" />
          <span>Help &amp; Support</span>
        </button>
      </div>

      {/* User profile footer */}
      <div className="border-t border-[#F0F1F7] p-3">
        <button
          type="button"
          onClick={() => handleSelect('settings')}
          className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-[#F5F6FB] transition-colors text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5250E4]"
        >
          <PersonAvatar id="emily" size={38} className="ring-[#F2F3FA]" />
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold text-[#171A2B] truncate">{profile.fullName}</div>
            <div className="text-[12px] text-[#7A7F95] truncate">{profile.plan}</div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#8E93A8] shrink-0" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block h-screen sticky top-0 z-20">{sidebarBody}</aside>

      {/* Mobile overlay drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#171A2B]/25 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full shadow-2xl">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
