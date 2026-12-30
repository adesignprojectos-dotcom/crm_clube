import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Bell,
  Plus,
  X,
  Menu,
  CheckCircle2,
  FileText,
  Target,
  Clock,
  CheckCheck,
} from 'lucide-react';
import { NavPage, NotificationItem, WorkspaceState } from '../types/novanest';

interface TopBarProps {
  workspace: WorkspaceState;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenNewModal: () => void;
  onNavigate: (page: NavPage) => void;
  onMarkAllRead: () => void;
  onOpenMobileMenu: () => void;
}

export function TopBar({
  workspace,
  searchQuery,
  onSearchChange,
  onOpenNewModal,
  onNavigate,
  onMarkAllRead,
  onOpenMobileMenu,
}: TopBarProps) {
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const unreadCount = workspace.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const items: { id: string; label: string; meta: string; page: NavPage; kind: 'task' | 'doc' | 'goal' | 'focus' }[] = [];

    workspace.tasks.forEach((t) => {
      if (t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)) {
        items.push({ id: t.id, label: t.title, meta: `Task · ${t.dueDate}`, page: 'tasks', kind: 'task' });
      }
    });
    workspace.documents.forEach((d) => {
      if (d.title.toLowerCase().includes(q) || d.summary.toLowerCase().includes(q)) {
        items.push({ id: d.id, label: d.title, meta: `Document · ${d.editedAgo}`, page: 'documents', kind: 'doc' });
      }
    });
    workspace.goals.forEach((g) => {
      if (g.title.toLowerCase().includes(q) || g.category.toLowerCase().includes(q)) {
        items.push({ id: g.id, label: g.title, meta: `Goal · ${g.progress}%`, page: 'goals', kind: 'goal' });
      }
    });
    workspace.focusBlocks.forEach((f) => {
      if (f.title.toLowerCase().includes(q) || f.subtitle.toLowerCase().includes(q)) {
        items.push({ id: f.id, label: f.title, meta: `Focus · ${f.time}`, page: 'planner', kind: 'focus' });
      }
    });
    return items.slice(0, 7);
  }, [searchQuery, workspace]);

  return (
    <header className="sticky top-0 z-30 h-[66px] px-4 sm:px-6 lg:px-7 flex items-center justify-between gap-4 bg-white/95 backdrop-blur-md border-b border-[#F0F1F8]">
      <div className="flex items-center gap-3 flex-1 min-w-0 max-w-[520px]">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-xl text-[#42465B] hover:bg-[#F4F5FA] shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Search input */}
        <div ref={searchRef} className="relative flex-1 min-w-0">
          <div
            className={`flex items-center gap-2.5 h-[40px] px-3.5 rounded-[11px] border transition-all ${
              searchFocused
                ? 'bg-white border-[#C4C5F5] ring-2 ring-[#ECEAFD]'
                : 'bg-[#F8F9FC] border-[#EAEBF3] hover:border-[#D9DCEB]'
            }`}
          >
            <Search className="w-4 h-4 text-[#7D8298] shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search anything... (tasks, notes, files, people)"
              aria-label="Search workspace"
              className="w-full bg-transparent text-[13px] text-[#171A2B] placeholder:text-[#868BA1] focus:outline-none truncate"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="p-1 rounded-md text-[#7D8298] hover:text-[#171A2B] hover:bg-[#E7E9F3] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span className="hidden sm:inline-flex items-center text-[10.5px] font-medium text-[#8B90A5] bg-[#EFF0F6] rounded px-1.5 py-0.5 shrink-0">
                ⌘K
              </span>
            )}
          </div>

          {/* Search dropdown */}
          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-[48px] bg-white rounded-2xl border border-[#E6E8F2] shadow-xl p-2 z-40">
              {searchResults.length === 0 ? (
                <div className="px-3 py-5 text-center text-[13px] text-[#7A7F95]">
                  No results matching “{searchQuery}”
                </div>
              ) : (
                <div className="space-y-0.5">
                  {searchResults.map((res) => (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => {
                        onNavigate(res.page);
                        setSearchFocused(false);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F4F5FB] text-left cursor-pointer transition-colors"
                    >
                      <span className="w-7 h-7 rounded-lg bg-[#ECEAFD] text-[#5250E4] flex items-center justify-center shrink-0">
                        {res.kind === 'task' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {res.kind === 'doc' && <FileText className="w-3.5 h-3.5" />}
                        {res.kind === 'goal' && <Target className="w-3.5 h-3.5" />}
                        {res.kind === 'focus' && <Clock className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-medium text-[#171A2B] truncate">{res.label}</div>
                        <div className="text-[11.5px] text-[#7E8399] truncate">{res.meta}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-3 shrink-0">
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            className="relative w-10 h-10 rounded-xl flex items-center justify-center text-[#3A3E52] hover:bg-white hover:border-[#E6E8F2] border border-transparent transition-colors cursor-pointer"
          >
            <Bell className="w-[19px] h-[19px]" />
            {unreadCount > 0 && (
              <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#DF4E42] ring-2 ring-[#FAFBFD]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-[48px] w-[310px] sm:w-[340px] bg-white rounded-2xl border border-[#E6E8F2] shadow-xl p-3 z-40">
              <div className="flex items-center justify-between px-2 pb-2.5 border-b border-[#F0F1F7]">
                <span className="text-[13.5px] font-semibold text-[#171A2B]">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5250E4] hover:underline cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark all read
                  </button>
                )}
              </div>
              <div className="divide-y divide-[#F4F5FA] max-h-[280px] overflow-y-auto">
                {workspace.notifications.map((n: NotificationItem) => (
                  <div
                    key={n.id}
                    className={`px-2 py-3 rounded-lg ${n.read ? 'opacity-70' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#171A2B]">{n.title}</span>
                      <span className="text-[11px] text-[#8E93A8] shrink-0">{n.time}</span>
                    </div>
                    <p className="text-[12px] text-[#6E7387] mt-0.5">{n.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenNewModal}
          className="inline-flex items-center gap-1.5 h-[40px] px-5 rounded-xl bg-[#5250E4] hover:bg-[#4442CC] active:scale-[0.98] text-white text-[13.5px] font-semibold shadow-[0_6px_16px_-4px_rgba(82,80,228,0.45)] transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>New</span>
        </button>
      </div>
    </header>
  );
}
