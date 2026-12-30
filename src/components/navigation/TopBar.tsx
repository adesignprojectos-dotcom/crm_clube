import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CheckCheck, LoaderCircle, Menu, Plus, RefreshCw, RotateCcw, Search, Settings2, X } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { NOTIFICATION_CATEGORIES, type AppModuleId, type NotificationCategory, type NotificationPreference, type NotificationSettings } from '../../types/crm';
import { hasBrowserPushSubscription, isBrowserPushSupported, subscribeBrowserPush, unsubscribeBrowserPush } from '../../services/notifications/browserPush';
import { AttendanceClock } from '../../modules/attendance/AttendancePage';
import { useIsDesktop } from '../../hooks/useIsMobile';

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  inteligencia: 'Inteligência',
  venda: 'Vendas',
  alerta: 'Alertas',
  pagamento: 'Pagamentos',
  tarefa: 'Tarefas',
  seguimento: 'Acompanhamentos',
};

export function TopBar({
  onOpenMobileMenu,
  onQuickAction,
  updateAvailable = false,
  onApplyUpdate,
}: {
  onOpenMobileMenu: () => void;
  onQuickAction: (action: 'contact' | 'task') => void;
  updateAvailable?: boolean;
  onApplyUpdate?: () => void;
}) {
  const {
    mode,
    dataset,
    setActiveModule,
    setSelectedContactId,
    openNotificationTarget,
    globalSearch,
    setGlobalSearch,
    notificationUnreadCount,
    notificationHasMore,
    loadMoreNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    getNotificationSettings,
    updateNotificationPreference,
    savePushSubscription,
    removePushSubscription,
    notify,
    resetDemoData,
  } = useCRM();

  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [savingCategory, setSavingCategory] = useState<NotificationCategory | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const isDesktop = useIsDesktop();
  const quickMenuRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);

  // Fecho por toque/clique fora — em touch não existe mouseleave.
  useEffect(() => {
    if (!quickMenuOpen && !notifOpen) return;
    const onOutsidePointer = (event: Event) => {
      const target = event.target as Node;
      if (quickMenuOpen && quickMenuRef.current && !quickMenuRef.current.contains(target)) {
        setQuickMenuOpen(false);
      }
      if (notifOpen && notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsidePointer);
    document.addEventListener('touchstart', onOutsidePointer);
    return () => {
      document.removeEventListener('mousedown', onOutsidePointer);
      document.removeEventListener('touchstart', onOutsidePointer);
    };
  }, [quickMenuOpen, notifOpen]);

  const unreadCount = notificationUnreadCount;

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q || !dataset) return [];
    const results: Array<{ id: string; label: string; sub: string; module: AppModuleId; contactId?: string }> = [];

    for (const c of dataset.contacts) {
      if (`${c.fullName} ${c.email} ${c.phone} ${c.sector}`.toLowerCase().includes(q)) {
        results.push({ id: c.id, label: c.fullName, sub: `Contacto · ${c.sector || c.email}`, module: 'contacts', contactId: c.id });
      }
    }
    for (const pr of dataset.products) {
      if (`${pr.name} ${pr.code} ${pr.category}`.toLowerCase().includes(q)) {
        results.push({ id: pr.id, label: pr.name, sub: `Catálogo · ${pr.category}`, module: 'products' });
      }
    }
    for (const sc of dataset.scripts) {
      if (`${sc.title} ${sc.category}`.toLowerCase().includes(q)) {
        results.push({ id: sc.id, label: sc.title, sub: `Script · ${sc.category}`, module: 'scripts' });
      }
    }
    return results.slice(0, 8);
  }, [globalSearch, dataset]);

  const openNotificationSettings = async () => {
    setNotifOpen(true);
    setSettingsOpen(true);
    if (notificationSettings) return;
    if (mode !== 'authenticated') {
      setNotificationSettings({
        preferences: NOTIFICATION_CATEGORIES.map((category) => ({ category, pushEnabled: false })),
        hasPushSubscription: false,
        vapidPublicKey: null,
      });
      return;
    }
    setSettingsLoading(true);
    try {
      const settings = await getNotificationSettings();
      setNotificationSettings({ ...settings, hasThisBrowserSubscription: await hasBrowserPushSubscription() });
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Não foi possível carregar as definições.');
    } finally {
      setSettingsLoading(false);
    }
  };

  const enableBrowserPush = async () => {
    if (mode !== 'authenticated') {
      notify('info', 'Inicia sessão para ativar as notificações do navegador.');
      return;
    }
    setPushBusy(true);
    try {
      const current = notificationSettings ?? await getNotificationSettings();
      if (!current.vapidPublicKey) throw new Error('O servidor ainda não tem as chaves VAPID configuradas.');
      const subscription = await subscribeBrowserPush(current.vapidPublicKey);
      await savePushSubscription(subscription);
      const nextPreferences = current.preferences.some((preference) => preference.pushEnabled)
        ? current.preferences
        : current.preferences.map((preference) => ({ ...preference, pushEnabled: true }));
      await Promise.all(nextPreferences.map((preference) =>
        updateNotificationPreference(preference.category, preference.pushEnabled)
      ));
      setNotificationSettings({ ...current, preferences: nextPreferences, hasPushSubscription: true, hasThisBrowserSubscription: true });
      notify('success', 'Notificações do navegador ativadas.');
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Não foi possível ativar o push.');
    } finally {
      setPushBusy(false);
    }
  };

  const disableBrowserPush = async () => {
    if (mode !== 'authenticated') return;
    setPushBusy(true);
    try {
      const endpoint = await unsubscribeBrowserPush();
      if (endpoint) await removePushSubscription(endpoint);
      await Promise.all(NOTIFICATION_CATEGORIES.map((category) => updateNotificationPreference(category, false)));
      const updated = await getNotificationSettings();
      setNotificationSettings({ ...updated, hasThisBrowserSubscription: false });
      notify('success', 'Notificações push desativadas neste navegador.');
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Não foi possível desativar o push.');
    } finally {
      setPushBusy(false);
    }
  };

  const toggleCategoryPush = async (preference: NotificationPreference) => {
    if (mode !== 'authenticated' || !notificationSettings?.hasPushSubscription) return;
    setSavingCategory(preference.category);
    try {
      const pushEnabled = !preference.pushEnabled;
      await updateNotificationPreference(preference.category, pushEnabled);
      setNotificationSettings((current) => current ? {
        ...current,
        preferences: current.preferences.map((item) => item.category === preference.category ? { ...item, pushEnabled } : item),
      } : current);
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Não foi possível guardar a preferência.');
    } finally {
      setSavingCategory(null);
    }
  };

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      await loadMoreNotifications();
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Não foi possível carregar mais notificações.');
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E8EBEF] bg-white px-4 sm:px-6 shrink-0">
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menu de navegação"
          className="rounded-lg border border-[#E8EBEF] p-2 text-[#172B4D] hover:bg-[#F7F8FA] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        {mode === 'demo' && (
          <span
            title="Ambiente de Demonstração"
            className="text-xs font-semibold text-[#F96326] whitespace-nowrap"
          >
            Demo
          </span>
        )}
      </div>

      {/* Pesquisa Global */}
      <div
        className={`relative min-w-0 ${
          mobileSearchOpen
            ? 'flex-1'
            : 'hidden max-w-[260px] flex-1 md:block xl:max-w-[320px]'
        }`}
      >
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B778C]" />
        <input
          type="search"
          value={globalSearch}
          onFocus={() => setSearchOpen(true)}
          onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
          onChange={(e) => {
            setGlobalSearch(e.target.value);
            setSearchOpen(true);
          }}
          placeholder="Pesquisa global..."
          aria-label="Pesquisa global"
          className={`w-full rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] py-1.5 pl-9 text-sm text-[#252A34] placeholder:text-[#8993A4] focus:border-[#172B4D] focus:bg-white focus:outline-none ${
            mobileSearchOpen ? 'pr-9' : 'pr-3'
          }`}
        />
        {mobileSearchOpen && (
          <button
            type="button"
            aria-label="Fechar pesquisa"
            onClick={() => {
              setMobileSearchOpen(false);
              setGlobalSearch('');
              setSearchOpen(false);
            }}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#5E6C84] hover:text-[#172B4D]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        {searchOpen && globalSearch.trim().length > 0 && (
          <div className="absolute left-0 right-0 top-full z-40 mt-1.5 rounded-xl border border-[#E8EBEF] bg-white p-1.5 shadow-sm">
            {searchResults.length === 0 ? (
              <p className="px-3 py-2.5 text-xs text-[#6B778C]">Nenhum resultado encontrado.</p>
            ) : (
              searchResults.map((res) => (
                <button
                  key={`${res.module}-${res.id}`}
                  type="button"
                  onMouseDown={() => {
                    if (res.contactId) setSelectedContactId(res.contactId);
                    else setSelectedContactId(null);
                    setActiveModule(res.module);
                    setSearchOpen(false);
                    setMobileSearchOpen(false);
                    setGlobalSearch('');
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-[#F7F8FA]"
                >
                  <span className="font-medium text-[#172B4D] truncate">{res.label}</span>
                  <span className="ml-3 text-xs text-[#6B778C] shrink-0">{res.sub}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Atalho rápido agrupado (+) + Notificações + Conta */}
      <div className={`shrink-0 items-center gap-2 ${mobileSearchOpen ? 'hidden' : 'flex'}`}>
        <button
          type="button"
          onClick={() => {
            setMobileSearchOpen(true);
            setSearchOpen(true);
          }}
          aria-label="Abrir pesquisa global"
          className="rounded-lg border border-[#E8EBEF] p-2 text-[#172B4D] hover:bg-[#F7F8FA] md:hidden"
        >
          <Search className="h-4 w-4" />
        </button>
        <AttendanceClock />
        <div
          ref={quickMenuRef}
          className="relative"
          onMouseEnter={() => {
            if (isDesktop) setQuickMenuOpen(true);
          }}
          onMouseLeave={() => {
            if (isDesktop) setQuickMenuOpen(false);
          }}
        >
          <button
            type="button"
            onClick={() => setQuickMenuOpen((o) => !o)}
            aria-label="Criar novo registo"
            aria-expanded={quickMenuOpen}
            aria-haspopup="menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F96326] text-white transition-colors hover:bg-[#E05218]"
          >
            <Plus className="h-4 w-4" />
          </button>
          {quickMenuOpen && (
            <div
              role="menu"
              aria-label="Opções de criação rápida"
              className="absolute right-0 top-full z-40 pt-1.5 w-44"
            >
              <div className="rounded-xl border border-[#E8EBEF] bg-white p-1.5 shadow-md">
                {(
                  [
                    { id: 'contact', label: 'Contacto' },
                    ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setQuickMenuOpen(false);
                      onQuickAction(opt.id);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#172B4D] hover:bg-[#F7F8FA]"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#F96326]" />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Notificações */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => { setNotifOpen((o) => !o); setSettingsOpen(false); }}
            aria-label={`Notificações (${unreadCount} pendentes)`}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E8EBEF] bg-white text-[#172B4D] hover:bg-[#F7F8FA]"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F96326] px-1 text-[10px] font-bold text-white tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>
          {notifOpen && (
            <div className="absolute right-0 top-full z-40 mt-2 w-80 rounded-xl border border-[#E8EBEF] bg-white p-3 shadow-sm">
              <div className="flex items-center justify-between border-b border-[#E8EBEF] pb-2">
                <span className="text-xs font-bold text-[#172B4D]">Centro de Notificações</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={settingsOpen ? 'Voltar às notificações' : 'Definições de notificações'}
                    title="Definições"
                    onClick={() => settingsOpen ? setSettingsOpen(false) : void openNotificationSettings()}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5E6C84] hover:bg-[#F7F8FA]"
                  >
                    <Settings2 className="h-4 w-4" />
                  </button>
                  {!settingsOpen && (
                    <button
                      type="button"
                      disabled={unreadCount === 0}
                      onClick={() => void markAllNotificationsRead().catch((error) => notify('error', error instanceof Error ? error.message : 'Não foi possível marcar como lidas.'))}
                      className="text-xs font-medium text-[#F96326] hover:underline disabled:cursor-default disabled:opacity-40 disabled:no-underline"
                    >
                      Marcar lidas
                    </button>
                  )}
                </div>
              </div>
              {settingsOpen ? (
                <div className="mt-2 max-h-[min(70vh,420px)] space-y-3 overflow-y-auto">
                  {settingsLoading ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#6B778C]">
                      <LoaderCircle className="h-4 w-4 animate-spin" /> A carregar definições…
                    </div>
                  ) : (
                    <>
                      <p className="text-[11px] leading-relaxed text-[#6B778C]">
                        Escolhe os avisos que queres receber fora do CRM. Os avisos continuam disponíveis no centro.
                      </p>
                      {!isBrowserPushSupported() && (
                        <p className="rounded-lg bg-amber-50 p-2 text-[11px] text-amber-800">
                          Este navegador precisa de HTTPS ou localhost e suporte a Service Worker para receber push.
                        </p>
                      )}
                      {mode === 'demo' ? (
                        <p className="rounded-lg bg-[#F7F8FA] p-2 text-[11px] text-[#6B778C]">
                          O push fica disponível depois de iniciares sessão.
                        </p>
                      ) : notificationSettings?.vapidPublicKey ? (
                        <button
                          type="button"
                          disabled={pushBusy || !isBrowserPushSupported()}
                          onClick={() => void (notificationSettings.hasThisBrowserSubscription ? disableBrowserPush() : enableBrowserPush())}
                          className="flex w-full items-center justify-between rounded-lg border border-[#E8EBEF] px-3 py-2 text-xs font-semibold text-[#172B4D] hover:border-[#F96326] disabled:opacity-50"
                        >
                          <span>{notificationSettings.hasThisBrowserSubscription ? 'Desativar neste navegador' : 'Ativar notificações do navegador'}</span>
                          {pushBusy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : notificationSettings.hasThisBrowserSubscription ? <CheckCheck className="h-4 w-4 text-emerald-600" /> : <Bell className="h-4 w-4" />}
                        </button>
                      ) : (
                        <p className="rounded-lg bg-amber-50 p-2 text-[11px] text-amber-800">
                          O servidor ainda não tem as chaves VAPID configuradas. O centro de notificações continua ativo.
                        </p>
                      )}
                      <div className="space-y-1 border-t border-[#E8EBEF] pt-2">
                        <p className="pb-1 text-[11px] font-semibold text-[#5E6C84]">Categorias push</p>
                        {(notificationSettings?.preferences ?? []).map((preference) => (
                          <label key={preference.category} className="flex items-center justify-between gap-3 rounded-md px-1 py-1.5 text-xs text-[#172B4D]">
                            <span>{CATEGORY_LABELS[preference.category]}</span>
                            <input
                              type="checkbox"
                              checked={preference.pushEnabled}
                              disabled={mode !== 'authenticated' || !notificationSettings?.hasPushSubscription || savingCategory === preference.category}
                              onChange={() => void toggleCategoryPush(preference)}
                              aria-label={`Push: ${CATEGORY_LABELS[preference.category]}`}
                              className="h-4 w-4 accent-[#F96326] disabled:opacity-40"
                            />
                          </label>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="mt-2 max-h-[min(70vh,420px)] space-y-2 overflow-y-auto">
                  {(dataset?.notifications ?? []).length === 0 &&
                  (dataset?.recommendations ?? []).filter((r) => r.status === 'pendente').length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#6B778C]">Sem notificações.</p>
                  ) : (
                    <>
                      {(dataset?.recommendations ?? [])
                        .filter((r) => r.status === 'pendente')
                        .slice(0, 3)
                        .map((rec) => (
                          <button
                            key={rec.id}
                            type="button"
                            onClick={() => {
                              setActiveModule('recommendations');
                              setNotifOpen(false);
                            }}
                            className="block w-full rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-2.5 text-left hover:border-[#F96326]"
                          >
                            <p className="text-xs font-semibold text-[#172B4D]">{rec.title}</p>
                            <p className="mt-0.5 text-[11px] text-[#5E6C84] line-clamp-2">{rec.reason}</p>
                          </button>
                        ))}
                      {(dataset?.notifications ?? []).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.isRead) void markNotificationRead(n.id).catch((error) => notify('error', error instanceof Error ? error.message : 'Não foi possível marcar a notificação.'));
                            if (n.linkModule) openNotificationTarget(n);
                            else setActiveModule('dashboard');
                            setNotifOpen(false);
                          }}
                          className={`block w-full rounded-lg border p-2.5 text-left ${
                            n.isRead ? 'border-[#E8EBEF] bg-white' : 'border-[#F96326]/40 bg-[#FFF8F5]'
                          }`}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#172B4D]">{n.title}</span>
                            {!n.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-[#F96326]" aria-label="Não lida" />}
                          </span>
                          <p className="mt-0.5 text-[11px] text-[#5E6C84]">{n.message}</p>
                        </button>
                      ))}
                      {notificationHasMore && (
                        <button
                          type="button"
                          disabled={loadingMore}
                          onClick={() => void loadMore()}
                          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E8EBEF] py-2 text-xs font-medium text-[#5E6C84] hover:bg-[#F7F8FA] disabled:opacity-50"
                        >
                          {loadingMore && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                          Carregar mais
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {updateAvailable && (
          <button
            type="button"
            onClick={onApplyUpdate}
            title="Há uma atualização disponível — clicar para atualizar"
            aria-label="Atualização disponível — atualizar agora"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#F96326]/50 bg-[#FFF8F5] text-[#F96326] hover:bg-[#FDEEE6]"
          >
            <RefreshCw className="h-4 w-4" />
            <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#F96326]" aria-hidden="true" />
          </button>
        )}

        {mode === 'demo' && (
          <>
            <button
              type="button"
              onClick={resetDemoData}
              title="Repor dados de demonstração"
              aria-label="Repor dados de demonstração"
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E8EBEF] bg-white text-[#5E6C84] hover:bg-[#F7F8FA]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </>
        )}
      </div>
    </header>
  );
}
