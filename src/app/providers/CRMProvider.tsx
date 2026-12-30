import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { authFetch, consumePasswordRecoveryRequest, getSession, logOut, onAuthStateChange, removeProfileAvatar, requestPasswordReset, signInWithEmail, signUpWithEmail, subscribeToNotificationChanges, updatePassword, updateUserProfile, type SupabaseUser, type UserProfileMetadata } from '../../lib/supabase';
import { createDemoDataset } from '../../services/demo/seedData';
import { generateRecommendations } from '../../modules/intelligence/engine';
import { getPartnerAvailableBalance, getPartnerReferralValidationError, getWithdrawalRequestValidationError, isFirstCommissionWithdrawal, isPartnerReadyForActivation } from '../../modules/partners/rules';
import { AUTO_CONTACTED_PARTNER_SUBJECT, AUTO_CONTACTED_PARTNER_CHANNEL, buildPartnerApproachMessage } from '../../modules/partners/partnerContact';
import { hasPermission } from '../../lib/rbac';
import { DEFAULT_IMPORT_LIMIT, findExistingContact, previewImportRows, type ContactImportResult, type ContactImportTarget } from '../../lib/contactImport';
import { getModuleFromPathname } from '../../types/crm';
import type {
  AppModuleId,
  AuditLog,
  CRMDataset,
  CommissionPayment,
  CommissionWithdrawal,
  CommunicationLog,
  Contact,
  ContactRelationship,
  Goal,
  NotificationItem,
  NotificationPreference,
  NotificationSettings,
  Objection,
  Payment,
  PermissionKey,
  Product,
  Referral,
  Sale,
  Script,
  Task,
  Workspace,
  WorkspaceMember,
} from '../../types/crm';

const DEMO_STORAGE_KEY = 'sci_crm_demo_dataset_v2';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface CRMContextValue {
  mode: 'loading' | 'auth_gate' | 'authenticated' | 'demo' | 'password_reset' | 'workspace_error';
  workspaceError: string | null;
  user: SupabaseUser | null;
  dataset: CRMDataset | null;
  activeModule: AppModuleId;
  setActiveModule: (module: AppModuleId) => void;
  selectedContactId: string | null;
  setSelectedContactId: (id: string | null) => void;
  notificationTarget: { module: AppModuleId; recordId: string; notificationId: string } | null;
  openNotificationTarget: (notification: NotificationItem) => void;
  clearNotificationTarget: () => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  toasts: ToastMessage[];
  notify: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
  can: (permission: PermissionKey) => boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<boolean>;
  requestPasswordReset: (email: string) => Promise<void>;
  resetPassword: (newPassword: string) => Promise<void>;
  finishPasswordReset: () => Promise<void>;
  enterDemoMode: () => void;
  exitSession: () => Promise<void>;
  resetDemoData: () => void;
  reloadData: () => Promise<void>;
  // Operações de negócio (conectadas ao PostgreSQL quando autenticado ou Sandbox em Demo)
  updateWorkspace: (patch: Partial<Workspace>) => Promise<void>;
  updateOwnProfile: (profile: UserProfileMetadata) => Promise<void>;
  inviteMember: (data: {
    fullName: string;
    invitedEmail: string;
    role: WorkspaceMember['role'];
    teamName?: string;
    supervisorMemberId?: string | null;
  }) => Promise<void>;
  updateMember: (id: string, patch: Partial<WorkspaceMember>) => Promise<void>;
  registerTeamMember: (data: {
    fullName: string;
    position?: string;
    phone?: string;
    shiftId?: string | null;
    teamName?: string;
    role?: WorkspaceMember['role'];
    supervisorMemberId?: string | null;
  }) => Promise<void>;
  createContact: (data: Partial<Contact> & {
    companyId?: string;
    roleType?: string;
    initialRelationshipType?: string;
    relationshipType?: ContactRelationship['relationshipType'];
    relationshipStatus?: string;
  }) => Promise<Contact | null>;
  updateContact: (id: string, patch: Partial<Contact>) => Promise<void>;
  deleteContact: (id: string) => Promise<void>;
  importContacts: (items: Array<Partial<Contact> & { relationshipType?: string; joinedAt?: string }>) => Promise<ContactImportResult>;
  createRelationship: (data: Partial<ContactRelationship>) => Promise<ContactRelationship | null>;
  updateRelationship: (id: string, patch: Partial<ContactRelationship>) => Promise<void>;
  deleteRelationship: (id: string) => Promise<void>;
  activatePartner: (contactId: string, opts?: { relationshipId?: string; trainingCompleted?: boolean; notes?: string }) => Promise<void>;
  runIntelligenceRefresh: () => Promise<{ newRecommendationsCount: number; newPersonasCount: number }>;
  resolveRecommendation: (id: string, status: 'aplicada' | 'ignorada', outcome?: 'positivo' | 'neutro' | 'negativo' | null, outcomeNotes?: string) => Promise<void>;
  createReferral: (data: Partial<Referral>) => Promise<Referral | null>;
  updateReferral: (id: string, patch: Partial<Referral>) => Promise<void>;
  deleteReferral: (id: string) => Promise<void>;
  createGoal: (data: Partial<Goal>) => Promise<Goal | null>;
  updateGoal: (id: string, patch: Partial<Goal>, reason?: string) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  createScript: (data: Partial<Script>) => Promise<void>;
  createScripts: (items: Array<Partial<Script>>) => Promise<number>;
  updateScript: (id: string, patch: Partial<Script>) => Promise<void>;
  createObjection: (data: Partial<Objection>) => Promise<void>;
  updateObjection: (id: string, patch: Partial<Objection>) => Promise<void>;
  logCommunication: (data: Partial<CommunicationLog>) => Promise<boolean>;
  updateCommunicationLog: (id: string, patch: Partial<CommunicationLog>) => Promise<boolean>;
  recordAttendance: (action: 'iniciar' | 'almoco' | 'regresso' | 'saida') => Promise<void>;
  submitPartnerDailyReport: (workDate: string) => Promise<void>;
  reviewPartnerDailyReport: (id: string, status: 'aprovado' | 'devolvido', reviewNote?: string) => Promise<void>;
  createProduct: (data: Partial<Product>) => Promise<void>;
  updateProduct: (id: string, patch: Partial<Product>) => Promise<void>;
  createTask: (data: Partial<Task>) => Promise<void>;
  createTasks: (items: Array<Partial<Task>>) => Promise<number>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<void>;
  createSale: (data: Partial<Sale>) => Promise<void>;
  updateSale: (id: string, patch: Partial<Sale> & { items?: Sale['items'] }) => Promise<void>;
  registerPayment: (data: Partial<Payment>) => Promise<void>;
  deletePayment: (id: string) => Promise<void>;
  createCommissionWithdrawal: (data: Partial<CommissionWithdrawal>) => Promise<CommissionWithdrawal | null>;
  completeCommissionWithdrawalKyc: (id: string, data: Partial<CommissionWithdrawal>) => Promise<CommissionWithdrawal | null>;
  confirmCommissionWithdrawal: (id: string, data: Partial<CommissionWithdrawal>) => Promise<CommissionWithdrawal | null>;
  cancelCommissionWithdrawal: (id: string, notes?: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  notificationUnreadCount: number;
  notificationHasMore: boolean;
  loadMoreNotifications: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  getNotificationSettings: () => Promise<NotificationSettings>;
  updateNotificationPreference: (category: NotificationPreference['category'], pushEnabled: boolean) => Promise<void>;
  savePushSubscription: (subscription: PushSubscriptionJSON) => Promise<void>;
  removePushSubscription: (endpoint: string) => Promise<void>;
}

const CRMContext: React.Context<CRMContextValue | null> =
  (import.meta.hot?.data.crmContext as React.Context<CRMContextValue | null> | undefined) ??
  createContext<CRMContextValue | null>(null);
if (import.meta.hot) {
  // Keep provider and consumer on the same context object across Vite HMR updates.
  import.meta.hot.data.crmContext = CRMContext;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Mensagem única e detalhada do resultado de uma importação de contactos. */
function buildImportSummary(result: ContactImportResult, importLimit: number): string {
  const parts: string[] = [`${result.count} contactos importados`];
  if (result.registeredCount > 0) parts.push(`${result.registeredCount} já estavam cadastrados`);
  if (result.repeatedCount > 0) parts.push(`${result.repeatedCount} repetidos no ficheiro`);
  if (result.overLimitCount > 0) parts.push(`${result.overLimitCount} acima do limite de ${importLimit}`);
  if (result.relationshipsCreated > 0) parts.push(`${result.relationshipsCreated} relacionamentos criados`);
  return `${parts.join(' · ')}.`;
}

function makeDemoAudit(ds: CRMDataset, action: string, entityType: string, entityId = ''): AuditLog {
  return {
    id: makeId('aud'),
    workspaceId: ds.workspace.id,
    actorEmail: ds.currentMember.invitedEmail,
    action,
    entityType,
    entityId,
    details: {},
    createdAt: new Date().toISOString(),
  };
}

function makeDemoNotification(
  ds: CRMDataset,
  title: string,
  message: string,
  category: string,
  linkModule: AppModuleId,
  linkRecordId = ''
): NotificationItem {
  return {
    id: makeId('notif'),
    workspaceId: ds.workspace.id,
    title,
    message,
    category,
    isRead: false,
    linkModule,
    linkRecordId,
    createdAt: new Date().toISOString(),
  };
}

export function CRMProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<CRMContextValue['mode']>('loading');
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [dataset, setDataset] = useState<CRMDataset | null>(null);
  const [storedNotificationUnreadCount, setStoredNotificationUnreadCount] = useState(0);
  const [storedNotificationHasMore, setStoredNotificationHasMore] = useState(false);
  const [activeModule, setActiveModuleState] = useState<AppModuleId>(() =>
    typeof window === 'undefined' ? 'dashboard' : getModuleFromPathname(window.location.pathname) ?? 'dashboard'
  );
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [notificationTarget, setNotificationTarget] = useState<CRMContextValue['notificationTarget']>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const authUserIdRef = useRef<string | null>(null);
  const datasetRef = useRef<CRMDataset | null>(null);
  const modeRef = useRef<CRMContextValue['mode']>('loading');

  const setActiveModule = useCallback((module: AppModuleId) => {
    setActiveModuleState(module);
    if (typeof window !== 'undefined' && window.location.pathname !== `/${module}`) {
      window.history.pushState({ crmModule: module }, '', `/${module}`);
    }
  }, []);

  useEffect(() => {
    const syncModuleFromHistory = () => {
      const module = getModuleFromPathname(window.location.pathname);
      if (module) setActiveModuleState(module);
      else setActiveModuleState('dashboard');
    };
    window.addEventListener('popstate', syncModuleFromHistory);
    return () => window.removeEventListener('popstate', syncModuleFromHistory);
  }, []);

  useEffect(() => {
    datasetRef.current = dataset;
    modeRef.current = mode;
  }, [dataset, mode]);

  const notify = useCallback((type: ToastMessage['type'], text: string) => {
    const id = makeId('toast');
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const openNotificationTarget = useCallback((notification: NotificationItem) => {
    const module = notification.linkModule as AppModuleId | null;
    const allowedModules: AppModuleId[] = [
      'dashboard', 'contacts', 'partners', 'intelligence',
      'market_analysis', 'recommendations', 'sales', 'goals', 'scripts', 'objections', 'interactions', 'tasks', 'calendar',
      'products', 'reports', 'users', 'settings', 'help',
    ];
    if (!module || !allowedModules.includes(module)) return;
    setActiveModule(module);
    if (module === 'contacts' && notification.linkRecordId) setSelectedContactId(notification.linkRecordId);
    setNotificationTarget({ module, recordId: notification.linkRecordId || '', notificationId: notification.id });
  }, []);
  const clearNotificationTarget = useCallback(() => setNotificationTarget(null), []);

  const persistDemo = useCallback((next: CRMDataset) => {
    datasetRef.current = next;
    setDataset(next);
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const enterDemoMode = useCallback(() => {
    try {
      const saved = localStorage.getItem(DEMO_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CRMDataset;
        if (parsed && parsed.workspace && Array.isArray(parsed.contacts)) {
          setDataset({
            ...parsed,
            contactRelationships: parsed.contactRelationships ?? [],
            referrals: parsed.referrals ?? [],
            goals: parsed.goals ?? [],
            partnerDailyReports: parsed.partnerDailyReports ?? [],
            attendanceRecords: parsed.attendanceRecords ?? [],
            commissionPayments: parsed.commissionPayments ?? [],
            commissionWithdrawals: parsed.commissionWithdrawals ?? [],
          });
          setMode('demo');
          return;
        }
      }
    } catch {
      // Ignore malformed stored demo data
    }
    const seed = createDemoDataset();
    persistDemo(seed);
    setMode('demo');
  }, [persistDemo]);

  const reloadData = useCallback(async () => {
    if (mode === 'demo') return;
    try {
      const res = await authFetch('/api/crm/bootstrap');
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Erro ao carregar dados.');
      }
      const json = (await res.json()) as CRMDataset & { notificationUnreadCount?: number; notificationHasMore?: boolean };
      const normalized = {
        ...json,
        partnerDailyReports: json.partnerDailyReports ?? [],
        attendanceRecords: json.attendanceRecords ?? [],
        commissionWithdrawals: json.commissionWithdrawals ?? [],
        communicationLogs: (json.communicationLogs ?? []).map((log) => ({
          ...log,
          approach: log.approach ?? '',
          responseAt: log.responseAt ?? null,
          nextSteps: log.nextSteps ?? '',
          memberId: log.memberId ?? null,
          dailyReportId: log.dailyReportId ?? null,
        })),
      };
      setDataset(normalized);
      setStoredNotificationUnreadCount(json.notificationUnreadCount ?? normalized.notifications.filter((item) => !item.isRead).length);
      setStoredNotificationHasMore(json.notificationHasMore ?? normalized.notifications.length >= 20);
      setWorkspaceError(null);
      setMode('authenticated');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Não foi possível carregar o workspace.';
      setWorkspaceError(message);
      setMode('workspace_error');
      throw error;
    }
  }, [mode]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    let active = true;
    const unsub = onAuthStateChange((_event, session) => {
      const currentUser = session?.user ?? null;
      const previousUserId = authUserIdRef.current;
      authUserIdRef.current = currentUser?.id ?? null;
      setUser(currentUser);
      if (currentUser && consumePasswordRecoveryRequest()) {
        setDataset(null);
        setMode('password_reset');
        return;
      }
      if (currentUser) {
        // O Supabase reemite SIGNED_IN quando a janela volta ao primeiro plano
        // (visibilitychange). Se for o mesmo utilizador com dados já carregados,
        // ignora para não reiniciar a UI — a sessão mantém-se e os dados
        // actualizam-se silenciosamente após cada operação.
        if (
          previousUserId === currentUser.id &&
          datasetRef.current !== null &&
          modeRef.current === 'authenticated'
        ) {
          return;
        }
        setWorkspaceError(null);
        setMode('loading');
        void authFetch('/api/crm/bootstrap').then(async (res) => {
          if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            const providerCode = typeof body.providerCode === 'string' ? ` (${body.providerCode})` : '';
            const error = new Error(`${body.error || 'Falha ao carregar workspace.'}${providerCode}`) as Error & { status?: number };
            error.status = res.status;
            throw error;
          }
          const json = (await res.json()) as CRMDataset & { notificationUnreadCount?: number; notificationHasMore?: boolean };
          if (!active) return;
          const data = {
            ...json,
            partnerDailyReports: json.partnerDailyReports ?? [],
            attendanceRecords: json.attendanceRecords ?? [],
            communicationLogs: (json.communicationLogs ?? []).map((log) => ({
              ...log,
              approach: log.approach ?? '',
              responseAt: log.responseAt ?? null,
              nextSteps: log.nextSteps ?? '',
              memberId: log.memberId ?? null,
              dailyReportId: log.dailyReportId ?? null,
            })),
          };
          setDataset(data);
          setStoredNotificationUnreadCount(json.notificationUnreadCount ?? data.notifications.filter((item) => !item.isRead).length);
          setStoredNotificationHasMore(json.notificationHasMore ?? data.notifications.length >= 20);
          setMode('authenticated');
        }).catch(async (error) => {
          console.error(error);
          const session = await getSession().catch(() => null);
          console.warn('[auth] bootstrap falhou. Sessão:', session
            ? { expires_at: session.expires_at, agora: Math.floor(Date.now() / 1000), temAccessToken: Boolean(session.access_token) }
            : 'nenhuma');
          if (!active) return;
          setDataset(null);
          const status = error instanceof Error && 'status' in error ? error.status : undefined;
          if (status === 401) {
            await logOut().catch(() => undefined);
            setMode('auth_gate');
            notify('error', 'A sessão expirou. Inicie sessão novamente.');
            return;
          }
          const message = error instanceof Error ? error.message : 'Não foi possível carregar o workspace.';
          setWorkspaceError(message);
          setMode('workspace_error');
        });
      } else if (autostart) {
        enterDemoMode();
      } else {
        setDataset(null);
        setMode('auth_gate');
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [enterDemoMode, notify]);

  const can = useCallback(
    (permission: PermissionKey) => hasPermission(dataset?.currentMember, permission),
    [dataset?.currentMember]
  );

  const loginWithEmail = async (email: string, password: string) => {
    await signInWithEmail(email, password);
  };

  const registerWithEmail = async (email: string, password: string) => signUpWithEmail(email, password);

  const sendPasswordResetEmail = async (email: string) => {
    await requestPasswordReset(email);
  };

  const resetPassword = async (newPassword: string) => {
    await updatePassword(newPassword);
  };

  const finishPasswordReset = async () => {
    const res = await authFetch('/api/crm/bootstrap');
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || 'Não foi possível carregar o workspace.');
    }
    const data = (await res.json()) as CRMDataset & { notificationUnreadCount?: number; notificationHasMore?: boolean };
    setDataset(data);
    setStoredNotificationUnreadCount(data.notificationUnreadCount ?? data.notifications.filter((item) => !item.isRead).length);
    setStoredNotificationHasMore(data.notificationHasMore ?? data.notifications.length >= 20);
    setMode('authenticated');
  };

  const exitSession = async () => {
    if (mode === 'authenticated' || mode === 'password_reset') {
      await logOut();
    }
    setDataset(null);
    setMode('auth_gate');
  };

  const resetDemoData = () => {
    if (mode !== 'demo') return;
    const seed = createDemoDataset();
    persistDemo(seed);
    notify('info', 'Dados de demonstração repostos para o estado inicial.');
  };

  // Helper de chamada API autenticada
  const apiJson = async <T,>(url: string, method: string, body?: unknown): Promise<T> => {
    const res = await authFetch(url, {
      method,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((json as { error?: string }).error || 'Erro na operação.');
    }
    return json as T;
  };

  const refreshNotifications = async () => {
    if (mode !== 'authenticated') return;
    const page = await apiJson<{
      items: NotificationItem[];
      unreadCount: number;
      hasMore: boolean;
    }>('/api/crm/notifications?limit=20&offset=0', 'GET');
    setDataset((current) => current ? { ...current, notifications: page.items } : current);
    setStoredNotificationUnreadCount(page.unreadCount);
    setStoredNotificationHasMore(page.hasMore);
  };

  const loadMoreNotifications = async () => {
    if (mode === 'demo' || mode !== 'authenticated' || !dataset || !storedNotificationHasMore) return;
    const offset = dataset.notifications.length;
    const page = await apiJson<{ items: NotificationItem[]; unreadCount: number; hasMore: boolean }>(
      `/api/crm/notifications?limit=20&offset=${offset}`,
      'GET'
    );
    setDataset((current) => current ? {
      ...current,
      notifications: [...current.notifications, ...page.items.filter((item) => !current.notifications.some((existing) => existing.id === item.id))],
    } : current);
    setStoredNotificationUnreadCount(page.unreadCount);
    setStoredNotificationHasMore(page.hasMore);
  };

  const markNotificationRead = async (id: string) => {
    if (!dataset) return;
    const notification = dataset.notifications.find((item) => item.id === id);
    if (notification?.isRead) return;
    if (mode === 'demo') {
      if (!notification) return;
      persistDemo({ ...dataset, notifications: dataset.notifications.map((item) => item.id === id ? { ...item, isRead: true } : item) });
      return;
    }
    await apiJson(`/api/crm/notifications/${encodeURIComponent(id)}/read`, 'PUT');
    setDataset((current) => current ? {
      ...current,
      notifications: current.notifications.map((item) => item.id === id ? { ...item, isRead: true } : item),
    } : current);
    if (notification) setStoredNotificationUnreadCount((count) => Math.max(0, count - 1));
  };

  const getNotificationSettings = async () => apiJson<NotificationSettings>('/api/crm/notifications/settings', 'GET');

  const updateNotificationPreference = async (category: NotificationPreference['category'], pushEnabled: boolean) => {
    if (mode !== 'authenticated') throw new Error('As preferências de push estão disponíveis após iniciar sessão.');
    await apiJson('/api/crm/notifications/preferences', 'PUT', { category, pushEnabled });
  };

  const savePushSubscription = async (subscription: PushSubscriptionJSON) => {
    if (mode !== 'authenticated') throw new Error('O push está disponível após iniciar sessão.');
    await apiJson('/api/crm/notifications/push-subscriptions', 'POST', subscription);
  };

  const removePushSubscription = async (endpoint: string) => {
    if (mode !== 'authenticated') return;
    await apiJson('/api/crm/notifications/push-subscriptions', 'DELETE', { endpoint });
  };

  useEffect(() => {
    if (mode !== 'authenticated' || !user?.id) return;
    const refresh = () => {
      if (document.visibilityState === 'hidden') return;
      void authFetch('/api/crm/notifications?limit=20&offset=0').then(async (response) => {
        if (!response.ok) return;
        const page = await response.json() as { items: NotificationItem[]; unreadCount: number; hasMore: boolean };
        setDataset((current) => current ? { ...current, notifications: page.items } : current);
        setStoredNotificationUnreadCount(page.unreadCount);
        setStoredNotificationHasMore(page.hasMore);
      }).catch((error) => console.warn('[notifications] Inbox refresh failed.', error));
    };
    const unsubscribe = subscribeToNotificationChanges(user.id, refresh);
    document.addEventListener('visibilitychange', refresh);
    const fallbackTimer = window.setInterval(refresh, 60_000);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(fallbackTimer);
    };
  }, [mode, user?.id]);

  const updateWorkspace = async (patch: Partial<Workspace>) => {
    if (!dataset) return;
    if (mode === 'demo') {
      persistDemo({ ...dataset, workspace: { ...dataset.workspace, ...patch } });
      notify('success', 'Configurações do negócio actualizadas.');
      return;
    }
    await apiJson('/api/crm/workspace', 'PUT', { ...dataset.workspace, ...patch });
    await reloadData();
    notify('success', 'Configurações guardadas na base de dados.');
  };

  const updateOwnProfile = async (profile: UserProfileMetadata) => {
    if (!dataset) return;
    if (mode === 'demo') {
      try {
        localStorage.setItem(`sci_crm_demo_profile_v1:${dataset.currentMember.id}`, JSON.stringify(profile));
      } catch {
        notify('error', 'O armazenamento local está cheio. Remova uma foto menor e tente novamente.');
        throw new Error('Não foi possível guardar os dados do perfil neste dispositivo.');
      }
      const currentMember = { ...dataset.currentMember, fullName: profile.full_name };
      persistDemo({
        ...dataset,
        currentMember,
        members: dataset.members.map((member) =>
          member.id === currentMember.id ? { ...member, fullName: profile.full_name } : member
        ),
      });
      notify('success', 'Perfil actualizado neste ambiente de demonstração.');
      return;
    }

    const previousAvatarPath = typeof user?.user_metadata['avatar_path'] === 'string'
      ? user.user_metadata['avatar_path']
      : null;
    await apiJson('/api/crm/profile', 'PUT', { fullName: profile.full_name });
    const updatedUser = await updateUserProfile(profile);
    setUser(updatedUser);
    setDataset((current) => current ? {
      ...current,
      currentMember: { ...current.currentMember, fullName: profile.full_name },
      members: current.members.map((member) =>
        member.id === current.currentMember.id ? { ...member, fullName: profile.full_name } : member
      ),
    } : current);
    if (previousAvatarPath && previousAvatarPath !== profile.avatar_path) {
      await removeProfileAvatar(previousAvatarPath).catch(() => {
        notify('info', 'Perfil guardado; a foto anterior ficou no Storage e pode ser removida depois.');
      });
    }
    notify('success', 'Perfil actualizado com sucesso.');
  };

  const inviteMember = async (data: {
    fullName: string;
    invitedEmail: string;
    role: WorkspaceMember['role'];
    teamName?: string;
    supervisorMemberId?: string | null;
  }) => {
    if (!dataset) return;
    if (mode === 'demo') {
      const member: WorkspaceMember = {
        id: makeId('mem'),
        workspaceId: dataset.workspace.id,
        invitedEmail: data.invitedEmail,
        fullName: data.fullName,
        role: data.role,
        teamName: data.teamName || '',
        supervisorMemberId: data.supervisorMemberId || null,
        customPermissions: [],
        status: 'convidado',
      };
      persistDemo({ ...dataset, members: [...dataset.members, member] });
      notify('success', `Convite registado para ${data.fullName}.`);
      return;
    }
    await apiJson('/api/crm/members', 'POST', data);
    await reloadData();
    notify('success', `Colaborador ${data.fullName} convidado.`);
  };

  const updateMember = async (id: string, patch: Partial<WorkspaceMember>) => {
    if (!dataset) return;
    if (mode === 'demo') {
      const target = dataset.members.find((m) => m.id === id);
      persistDemo({
        ...dataset,
        members: dataset.members.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        auditLogs: [
          makeDemoAudit(dataset, `Actualizou permissões de ${target?.fullName || id}`, 'member', id),
          ...dataset.auditLogs,
        ],
      });
      notify('success', 'Permissões actualizadas.');
      return;
    }
    await apiJson(`/api/crm/members/${id}`, 'PUT', patch);
    await reloadData();
    notify('success', 'Permissões do colaborador actualizadas.');
  };

  const registerTeamMember = async (data: {
    fullName: string;
    position?: string;
    phone?: string;
    shiftId?: string | null;
    teamName?: string;
    role?: WorkspaceMember['role'];
    supervisorMemberId?: string | null;
  }) => {
    if (!dataset) return;
    const fullName = data.fullName.trim();
    if (!fullName) {
      notify('error', 'Informe o nome do colaborador.');
      return;
    }
    if (mode === 'demo') {
      const member: WorkspaceMember = {
        id: makeId('mem'),
        workspaceId: dataset.workspace.id,
        invitedEmail: 'sem-acesso',
        fullName,
        role: data.role ?? 'vendedor',
        teamName: data.teamName || '',
        position: data.position || '',
        phone: data.phone || '',
        shiftId: data.shiftId || null,
        supervisorMemberId: data.supervisorMemberId || null,
        customPermissions: [],
        status: 'ativo',
      };
      persistDemo({ ...dataset, members: [...dataset.members, member] });
      notify('success', `${fullName} adicionado à equipa (sem acesso ao sistema).`);
      return;
    }
    await apiJson('/api/crm/members', 'POST', { ...data, fullName, noAccess: true });
    await reloadData();
    notify('success', `${fullName} adicionado à equipa (sem acesso ao sistema).`);
  };

  const createContact = async (
    data: Partial<Contact> & {
      companyId?: string;
      roleType?: string;
      initialRelationshipType?: string;
      relationshipType?: ContactRelationship['relationshipType'];
      relationshipStatus?: string;
    }
  ): Promise<Contact | null> => {
    if (!dataset) return null;
    if (!data.fullName?.trim()) {
      notify('error', 'Informe o nome completo do contacto.');
      return null;
    }
    if (mode === 'demo') {
      const contact: Contact = {
        id: makeId('cont'),
        workspaceId: dataset.workspace.id,
        fullName: data.fullName.trim(),
        phone: data.phone || '',
        whatsapp: data.whatsapp || '',
        email: data.email || '',
        address: data.address || '',
        province: data.province || '',
        municipality: data.municipality || '',
        country: data.country || 'Angola',
        profession: data.profession || '',
        jobTitle: data.jobTitle || '',
        sector: data.sector || '',
        source: data.source || '',
        interests: data.interests || [],
        notes: data.notes || '',
        nextAction: data.nextAction || '',
        tags: data.tags || [],
        ownerMemberId: data.ownerMemberId || dataset.currentMember.id,
        archived: false,
        lastInteractionAt: null,
        createdAt: new Date().toISOString(),
      };
      const relationshipType = data.relationshipType || data.initialRelationshipType;
      const relationship: ContactRelationship | null = relationshipType
        ? {
            id: makeId('rel'),
            workspaceId: dataset.workspace.id,
            contactId: contact.id,
            companyId: data.companyId || null,
            relationshipType,
            status: data.relationshipStatus || (relationshipType === 'parceiro' ? 'registado' : relationshipType === 'potencial_parceiro' ? 'em_formacao' : 'activo'),
            source: data.source || '',
            ownerMemberId: data.ownerMemberId || dataset.currentMember.id,
            nextAction: data.nextAction || '',
            notes: data.notes || '',
            joinedAt: new Date().toISOString().slice(0, 10),
            activatedAt: '',
            trainingCompleted: false,
            trainingNotes: '',
            journeyStage: 'cadastrar',
            registrationValidated: false,
            integrationCompleted: false,
            preparationCompleted: false,
            createdAt: new Date().toISOString(),
          }
        : null;
      persistDemo({
        ...dataset,
        contacts: [contact, ...dataset.contacts],
        contactRelationships: relationship ? [relationship, ...dataset.contactRelationships] : dataset.contactRelationships,
      });
      notify('success', `Contacto "${contact.fullName}" criado.`);
      return contact;
    }
    const relationshipType = data.relationshipType || data.initialRelationshipType;
    const relationshipStatus = data.relationshipStatus || (
      relationshipType === 'parceiro' ? 'registado' : relationshipType === 'potencial_parceiro' ? 'em_formacao' : 'activo'
    );
    const result = await apiJson<{
      contact: Contact;
      relationship: ContactRelationship | null;
    }>('/api/crm/contacts', 'POST', { ...data, relationshipType, relationshipStatus });
    setDataset((current) => current ? {
      ...current,
      contacts: [result.contact, ...current.contacts],
      contactRelationships: result.relationship ? [result.relationship, ...current.contactRelationships] : current.contactRelationships,
    } : current);
    const created = result.contact;
    notify('success', `Contacto "${created.fullName}" registado.`);
    return created;
  };

  const updateContact = async (id: string, patch: Partial<Contact>) => {
    if (!dataset) return;
    if (mode === 'demo') {
      const target = dataset.contacts.find((c) => c.id === id);
      const nextAudit =
        typeof patch.archived === 'boolean' && target
          ? [
              makeDemoAudit(
                dataset,
                `${patch.archived ? 'Arquivou' : 'Reativou'} contacto ${target.fullName}`,
                'contact',
                id
              ),
              ...dataset.auditLogs,
            ]
          : dataset.auditLogs;
      persistDemo({
        ...dataset,
        contacts: dataset.contacts.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        auditLogs: nextAudit,
      });
      notify('success', 'Contacto actualizado.');
      return;
    }
    const updated = await apiJson<Contact>(`/api/crm/contacts/${id}`, 'PUT', patch);
    if (updated?.id) {
      setDataset((current) => current ? {
        ...current,
        contacts: current.contacts.map((contact) => contact.id === id ? updated : contact),
      } : current);
    }
    notify('success', 'Contacto actualizado.');
  };

  const deleteContact = async (id: string) => {
    if (!dataset) return;
    if (mode === 'demo') {
      const target = dataset.contacts.find((c) => c.id === id);
      persistDemo({
        ...dataset,
        contacts: dataset.contacts.filter((c) => c.id !== id),
        contactRelationships: dataset.contactRelationships.filter((r) => r.contactId !== id),
        referrals: dataset.referrals.filter((r) => r.partnerContactId !== id && r.clientContactId !== id),
        tasks: dataset.tasks.filter((t) => t.contactId !== id),
        auditLogs: [
          makeDemoAudit(dataset, `Eliminou contacto ${target?.fullName || id}`, 'contact', id),
          ...dataset.auditLogs,
        ],
      });
      if (selectedContactId === id) setSelectedContactId(null);
      notify('success', 'Contacto eliminado.');
      return;
    }
    await apiJson(`/api/crm/contacts/${id}`, 'DELETE');
    if (selectedContactId === id) setSelectedContactId(null);
    await reloadData();
    notify('success', 'Contacto eliminado.');
  };

  const importContacts = async (items: Array<Partial<Contact> & { relationshipType?: string; joinedAt?: string }>): Promise<ContactImportResult> => {
    const emptyResult: ContactImportResult = { count: 0, registeredCount: 0, repeatedCount: 0, overLimitCount: 0, relationshipsCreated: 0, created: [], registeredContacts: [] };
    if (!dataset || items.length === 0) return emptyResult;
    if (mode === 'demo') {
      const today = new Date().toISOString().slice(0, 10);
      const configuredLimit = Number(dataset.workspace.strategyConfig.contactsImportLimit);
      const importLimit = Number.isFinite(configuredLimit) && configuredLimit > 0 ? Math.floor(configuredLimit) : DEFAULT_IMPORT_LIMIT;
      const relationships: ContactRelationship[] = [...dataset.contactRelationships];
      const added: Contact[] = [];
      const makeRelationship = (contact: Contact, item: (typeof items)[number]): ContactRelationship => ({
        id: makeId('rel'),
        workspaceId: dataset.workspace.id,
        contactId: contact.id,
        companyId: null,
        relationshipType: item.relationshipType as ContactRelationship['relationshipType'],
        status: item.relationshipType === 'parceiro' ? 'registado' : item.relationshipType === 'potencial_parceiro' ? 'em_formacao' : 'activo',
        source: item.source || 'Importação CSV',
        ownerMemberId: contact.ownerMemberId || dataset.currentMember.id,
        nextAction: '',
        notes: '',
        joinedAt: item.joinedAt && /^\d{4}-\d{2}-\d{2}$/.test(item.joinedAt) ? item.joinedAt : today,
        activatedAt: '',
        trainingCompleted: false,
        trainingNotes: '',
        journeyStage: 'cadastrar',
        registrationValidated: false,
        integrationCompleted: false,
        preparationCompleted: false,
        createdAt: new Date().toISOString(),
      });

      // Pré-classificação partilhada com a API: novos, já cadastrados, repetidos e fora do limite.
      const preview = previewImportRows(items, dataset.contacts, importLimit);
      const targetByRow = new Map<(typeof items)[number], Contact>();
      for (const row of preview.fresh) {
        const contact: Contact = {
          id: makeId('cont'),
          workspaceId: dataset.workspace.id,
          fullName: row.fullName?.trim() || 'Sem Nome',
          phone: row.phone || '',
          whatsapp: row.whatsapp || '',
          email: row.email || '',
          address: '',
          province: row.province || '',
          municipality: '',
          country: 'Angola',
          profession: '',
          jobTitle: row.jobTitle || '',
          sector: row.sector || '',
          source: row.source || 'Importação CSV',
          interests: [],
          notes: '',
          nextAction: '',
          tags: [],
          ownerMemberId: dataset.currentMember.id,
          archived: false,
          lastInteractionAt: null,
          createdAt: new Date().toISOString(),
        };
        added.push(contact);
        targetByRow.set(row, contact);
      }
      for (const { row, contact } of preview.registered) targetByRow.set(row, contact);

      for (const row of items.slice(0, preview.limit)) {
        if (!row.relationshipType) continue;
        const target = targetByRow.get(row) ?? findExistingContact(row, added);
        if (!target) continue;
        if (!relationships.some((r) => r.contactId === target.id && r.relationshipType === row.relationshipType)) {
          relationships.push(makeRelationship(target, row));
        }
      }

      const relationshipsCreated = relationships.length - dataset.contactRelationships.length;
      const result: ContactImportResult = {
        count: added.length,
        registeredCount: preview.registered.length,
        repeatedCount: preview.repeated.length,
        overLimitCount: preview.overLimit,
        relationshipsCreated,
        created: added,
        registeredContacts: preview.registered
          .filter(({ contact }) => Boolean(contact.id))
          .map(({ contact }) => ({ id: contact.id, fullName: contact.fullName || '' })),
      };
      // Nada a fazer: o chamador mostra o aviso e mantém o modal aberto.
      if (!added.length && relationshipsCreated <= 0) return result;
      persistDemo({ ...dataset, contacts: [...added, ...dataset.contacts], contactRelationships: relationships });
      notify('success', buildImportSummary(result, importLimit));
      return result;
    }
    const res = await apiJson<{
      count: number;
      contacts?: Contact[];
      relationshipsCreated?: number;
      registeredCount?: number;
      repeatedCount?: number;
      overLimitCount?: number;
      importLimit?: number;
      registeredContacts?: ContactImportTarget[];
    }>('/api/crm/contacts/import', 'POST', { contacts: items });
    await reloadData();
    const result: ContactImportResult = {
      count: res.count,
      registeredCount: res.registeredCount ?? 0,
      repeatedCount: res.repeatedCount ?? 0,
      overLimitCount: res.overLimitCount ?? 0,
      relationshipsCreated: res.relationshipsCreated ?? 0,
      created: res.contacts ?? [],
      registeredContacts: res.registeredContacts ?? [],
    };
    notify('success', buildImportSummary(result, res.importLimit ?? DEFAULT_IMPORT_LIMIT));
    return result;
  };

  const createRelationship = async (data: Partial<ContactRelationship>): Promise<ContactRelationship | null> => {
    if (!dataset || !data.contactId || !data.relationshipType) {
      notify('error', 'Seleccione o contacto e o tipo de relacionamento.');
      return null;
    }
    const status = data.status || (data.relationshipType === 'parceiro' ? 'registado' : 'activo');
    const journeyFields = {
      journeyStage: data.journeyStage || 'cadastrar',
      registrationValidated: Boolean(data.registrationValidated),
      integrationCompleted: Boolean(data.integrationCompleted),
      preparationCompleted: Boolean(data.preparationCompleted),
    };
    if (data.relationshipType === 'potencial_parceiro' && status === 'activo') {
      notify('error', 'Um candidato só pode ser activado depois de passar para o relacionamento de parceiro.');
      return null;
    }
    if (data.relationshipType === 'parceiro' && status === 'activo' && !isPartnerReadyForActivation({
      ...journeyFields,
      trainingCompleted: Boolean(data.trainingCompleted),
    })) {
      notify('error', 'Conclua a validação do cadastro, integração, preparação e capacitação antes de activar o parceiro.');
      return null;
    }
    if (mode === 'demo') {
      const currentDataset = datasetRef.current ?? dataset;
      const rel: ContactRelationship = {
        id: makeId('rel'),
        workspaceId: currentDataset.workspace.id,
        contactId: data.contactId,
        companyId: data.companyId || null,
        relationshipType: data.relationshipType,
        status,
        source: data.source || '',
        ownerMemberId: data.ownerMemberId || currentDataset.currentMember.id,
        nextAction: data.nextAction || '',
        notes: data.notes || '',
        joinedAt: data.joinedAt || new Date().toISOString().slice(0, 10),
        activatedAt: data.activatedAt || (data.status === 'activo' && data.relationshipType === 'parceiro' ? new Date().toISOString().slice(0, 10) : ''),
        trainingCompleted: Boolean(data.trainingCompleted),
        trainingNotes: data.trainingNotes || '',
        ...journeyFields,
        createdAt: new Date().toISOString(),
      };
      persistDemo({
        ...currentDataset,
        contactRelationships: [rel, ...currentDataset.contactRelationships],
        auditLogs: [
          makeDemoAudit(dataset, `Associou relacionamento ${rel.relationshipType} ao contacto`, 'relationship', rel.id),
          ...dataset.auditLogs,
        ],
      });
      notify('success', 'Relacionamento comercial associado ao contacto.');
      return rel;
    }
    const created = await apiJson<ContactRelationship>('/api/crm/relationships', 'POST', data);
    await reloadData();
    notify('success', 'Relacionamento comercial adicionado.');
    return created;
  };

  const updateRelationship = async (id: string, patch: Partial<ContactRelationship>) => {
    if (!dataset) return;
    const currentDataset = mode === 'demo' ? datasetRef.current ?? dataset : dataset;
    const existing = currentDataset.contactRelationships.find((r) => r.id === id);
    if (!existing) return;
    const updated = { ...existing, ...patch };
    if (
      updated.relationshipType === 'parceiro' &&
      updated.status === 'activo' &&
      (existing.status !== 'activo' || existing.relationshipType !== 'parceiro') &&
      !isPartnerReadyForActivation(updated)
    ) {
      notify('error', 'Conclua a validação do cadastro, integração, preparação e capacitação antes de activar o parceiro.');
      return;
    }
    const effectivePatch = patch.status === 'activo' && (existing.status !== 'activo' || existing.relationshipType !== 'parceiro')
      ? { ...patch, journeyStage: 'primeira_venda' as const }
      : patch;
    const effectiveUpdated = { ...existing, ...effectivePatch };
    if (['primeira_venda', 'desenvolver', 'fidelizar'].includes(effectiveUpdated.journeyStage || '') && effectiveUpdated.status !== 'activo') {
      notify('error', 'Esta etapa exige um parceiro activo.');
      return;
    }
    const enteringContactedStatus =
      effectiveUpdated.status === 'contactado' &&
      existing.status !== 'contactado' &&
      ['parceiro', 'potencial_parceiro'].includes(effectiveUpdated.relationshipType);
    if (mode === 'demo') {
      const now = new Date().toISOString();
      const contact = currentDataset.contacts.find((item) => item.id === effectiveUpdated.contactId);
      const autoContactLog: CommunicationLog | null = enteringContactedStatus && contact ? {
        id: makeId('log'),
        workspaceId: currentDataset.workspace.id,
        contactId: contact.id,
        relationshipId: effectiveUpdated.id,
        referralId: null,
        scriptId: null,
        channel: AUTO_CONTACTED_PARTNER_CHANNEL,
        direction: 'saida',
        subject: AUTO_CONTACTED_PARTNER_SUBJECT,
        summary: '',
        approach: buildPartnerApproachMessage({
          contactName: contact.fullName,
          memberName: currentDataset.currentMember.fullName,
        }),
        responseAt: null,
        nextSteps: 'Aguardar resposta do parceiro.',
        memberId: currentDataset.currentMember.id,
        dailyReportId: null,
        outcome: 'sem_resposta',
        occurredAt: now,
      } : null;
      persistDemo({
        ...currentDataset,
        contactRelationships: currentDataset.contactRelationships.map((r) => (r.id === id ? { ...r, ...effectivePatch } : r)),
        communicationLogs: autoContactLog ? [autoContactLog, ...currentDataset.communicationLogs] : currentDataset.communicationLogs,
        auditLogs: effectivePatch.journeyStage && effectivePatch.journeyStage !== existing.journeyStage
          ? [makeDemoAudit(dataset, `Avançou parceiro na jornada para ${effectivePatch.journeyStage}`, 'relationship', id), ...dataset.auditLogs]
          : dataset.auditLogs,
      });
      notify('success', autoContactLog ? 'Parceiro marcado como contactado. O relatório está pronto para completar na aba Contacto.' : 'Relacionamento actualizado.');
      return;
    }
    const response = await apiJson<ContactRelationship & { autoContactLog?: CommunicationLog }>(`/api/crm/relationships/${id}`, 'PUT', effectivePatch);
    const { autoContactLog, ...savedRelationship } = response;
    const unconfirmedField = Object.entries(effectivePatch).find(([field, value]) => {
      if (value === undefined) return false;
      return savedRelationship[field as keyof ContactRelationship] !== value;
    });
    if (unconfirmedField) {
      throw new Error(`O servidor não confirmou a alteração do campo "${unconfirmedField[0]}".`);
    }
    setDataset((current) => current
      ? {
          ...current,
          contactRelationships: current.contactRelationships.map((relationship) =>
            relationship.id === id ? { ...relationship, ...savedRelationship } : relationship
          ),
          communicationLogs: autoContactLog
            ? [autoContactLog, ...current.communicationLogs.filter((log) => log.id !== autoContactLog.id)]
            : current.communicationLogs,
        }
      : current);
    notify('success', autoContactLog ? 'Parceiro marcado como contactado. O relatório está pronto para completar na aba Contacto.' : 'Relacionamento actualizado.');
  };

  const deleteRelationship = async (id: string) => {
    if (!dataset) return;
    if (mode === 'demo') {
      persistDemo({
        ...dataset,
        contactRelationships: dataset.contactRelationships.filter((r) => r.id !== id),
      });
      notify('success', 'Relacionamento removido.');
      return;
    }
    await apiJson(`/api/crm/relationships/${id}`, 'DELETE');
    await reloadData();
    notify('success', 'Relacionamento removido.');
  };

  const activatePartner = async (
    contactId: string,
    opts?: { relationshipId?: string; trainingCompleted?: boolean; notes?: string }
  ) => {
    if (!dataset) return;
    const today = new Date().toISOString().slice(0, 10);
    const existingPartner = dataset.contactRelationships.find(
      (r) => r.contactId === contactId && r.relationshipType === 'parceiro'
    );
    const targetRel =
      (opts?.relationshipId ? dataset.contactRelationships.find((r) => r.id === opts.relationshipId) : null) ??
      existingPartner;

    if (existingPartner?.status === 'activo') return;
    if (!targetRel || !isPartnerReadyForActivation({
      registrationValidated: targetRel.registrationValidated,
      integrationCompleted: targetRel.integrationCompleted,
      preparationCompleted: targetRel.preparationCompleted,
      trainingCompleted: opts?.trainingCompleted ?? targetRel.trainingCompleted,
    })) {
      notify('error', 'Antes de activar, conclua validação, integração, preparação e capacitação na jornada do parceiro.');
      return;
    }

    if (mode === 'demo') {
      if (existingPartner) {
        persistDemo({
          ...dataset,
          contactRelationships: dataset.contactRelationships.map((r) =>
            r.id === existingPartner.id
              ? {
                  ...r,
                  status: 'activo',
                  activatedAt: r.activatedAt || today,
                  journeyStage: 'primeira_venda',
                  registrationValidated: Boolean(targetRel.registrationValidated),
                  integrationCompleted: Boolean(targetRel.integrationCompleted),
                  preparationCompleted: Boolean(targetRel.preparationCompleted),
                  trainingCompleted: opts?.trainingCompleted ?? targetRel.trainingCompleted,
                  notes: opts?.notes ?? r.notes,
                }
              : r
          ),
          auditLogs: [
            makeDemoAudit(dataset, 'Activou relacionamento de parceiro comercial', 'relationship', existingPartner.id),
            ...dataset.auditLogs,
          ],
        });
      } else if (targetRel.relationshipType === 'potencial_parceiro') {
        persistDemo({
          ...dataset,
          contactRelationships: dataset.contactRelationships.map((r) => r.id === targetRel.id
            ? {
                ...r,
                relationshipType: 'parceiro',
                status: 'activo',
                journeyStage: 'primeira_venda',
                activatedAt: today,
                trainingCompleted: opts?.trainingCompleted ?? r.trainingCompleted,
              }
            : r
          ),
          auditLogs: [
            makeDemoAudit(dataset, 'Activou novo parceiro comercial', 'relationship', targetRel.id),
            ...dataset.auditLogs,
          ],
        });
      } else {
        const newRel: ContactRelationship = {
          id: makeId('rel'),
          workspaceId: dataset.workspace.id,
          contactId,
          companyId: targetRel?.companyId || null,
          relationshipType: 'parceiro',
          status: 'activo',
          source: targetRel?.source || 'Recrutamento de Parceiros',
          ownerMemberId: targetRel?.ownerMemberId || dataset.currentMember.id,
          nextAction: 'Realizar primeira indicação de cliente',
          notes: opts?.notes || 'Parceiro activado a partir do perfil unificado.',
          joinedAt: targetRel?.joinedAt || today,
          activatedAt: today,
          trainingCompleted: opts?.trainingCompleted ?? false,
          trainingNotes: '',
          journeyStage: 'primeira_venda',
          registrationValidated: Boolean(targetRel.registrationValidated),
          integrationCompleted: Boolean(targetRel.integrationCompleted),
          preparationCompleted: Boolean(targetRel.preparationCompleted),
          createdAt: new Date().toISOString(),
        };
        const updatedRels = targetRel
          ? dataset.contactRelationships.map((r) =>
              r.id === targetRel.id && r.relationshipType === 'potencial_parceiro' ? { ...r, status: 'encerrado' } : r
            )
          : dataset.contactRelationships;
        persistDemo({
          ...dataset,
          contactRelationships: [newRel, ...updatedRels],
          auditLogs: [
            makeDemoAudit(dataset, 'Activou novo parceiro comercial', 'relationship', newRel.id),
            ...dataset.auditLogs,
          ],
        });
      }
      notify('success', 'Parceiro activado com sucesso.');
      return;
    }

    if (existingPartner) {
      await apiJson(`/api/crm/relationships/${existingPartner.id}`, 'PUT', {
        status: 'activo',
        journeyStage: 'primeira_venda',
        activatedAt: existingPartner.activatedAt || today,
        trainingCompleted: opts?.trainingCompleted ?? existingPartner.trainingCompleted,
        registrationValidated: Boolean(targetRel.registrationValidated),
        integrationCompleted: Boolean(targetRel.integrationCompleted),
        preparationCompleted: Boolean(targetRel.preparationCompleted),
        notes: opts?.notes ?? existingPartner.notes,
      });
    } else if (targetRel.relationshipType === 'potencial_parceiro') {
      await apiJson(`/api/crm/relationships/${targetRel.id}`, 'PUT', {
        relationshipType: 'parceiro',
        status: 'activo',
        journeyStage: 'primeira_venda',
        activatedAt: today,
      });
    } else {
      await apiJson('/api/crm/relationships', 'POST', {
        contactId,
        companyId: targetRel?.companyId || null,
        relationshipType: 'parceiro',
        status: 'activo',
        journeyStage: 'primeira_venda',
        source: targetRel?.source || 'Recrutamento de Parceiros',
        ownerMemberId: targetRel?.ownerMemberId || dataset.currentMember.id,
        nextAction: 'Realizar primeira indicação de cliente',
        notes: opts?.notes || 'Parceiro activado.',
        joinedAt: targetRel?.joinedAt || today,
        activatedAt: today,
        trainingCompleted: opts?.trainingCompleted ?? false,
        registrationValidated: Boolean(targetRel?.registrationValidated),
        integrationCompleted: Boolean(targetRel?.integrationCompleted),
        preparationCompleted: Boolean(targetRel?.preparationCompleted),
      });
      if (targetRel && targetRel.relationshipType === 'potencial_parceiro') {
        await apiJson(`/api/crm/relationships/${targetRel.id}`, 'PUT', { status: 'encerrado' });
      }
    }
    await reloadData();
    notify('success', 'Parceiro activado com sucesso.');
  };

  const runIntelligenceRefresh = async () => {
    if (!dataset) return { newRecommendationsCount: 0, newPersonasCount: 0 };
    if (mode === 'demo') {
      const newRecs = generateRecommendations({
        stagnationDays: dataset.workspace.strategyConfig.stagnationDays || 7,
        contacts: dataset.contacts,
        tasks: dataset.tasks,
        logs: dataset.communicationLogs,
        relationships: dataset.contactRelationships,
        referrals: dataset.referrals,
        existingRecommendations: dataset.recommendations,
      }).map((r) => ({
        ...r,
        id: makeId('rec'),
        workspaceId: dataset.workspace.id,
        createdAt: new Date().toISOString(),
        resolvedAt: null,
      }));

      const nextNotifications =
        newRecs.length > 0
          ? [
              makeDemoNotification(
                dataset,
                'Análise de Inteligência Actualizada',
                `${newRecs.length} novas recomendações a partir dos dados actuais.`,
                'inteligencia',
                'recommendations'
              ),
              ...dataset.notifications,
            ]
          : dataset.notifications;

      persistDemo({
        ...dataset,
        recommendations: [...newRecs, ...dataset.recommendations],
        notifications: nextNotifications,
      });
      notify(
        'info',
        `Análise concluída: ${newRecs.length} recomendações novas.`
      );
      return { newRecommendationsCount: newRecs.length, newPersonasCount: 0 };
    }
    try {
      const res = await apiJson<{ newRecommendationsCount: number; newPersonasCount?: number }>(
        '/api/crm/intelligence/refresh',
        'POST'
      );
      await reloadData();
      notify(
        'info',
        `Motor nativo actualizado: ${res.newRecommendationsCount} recomendações novas.`
      );
      return { newRecommendationsCount: res.newRecommendationsCount ?? 0, newPersonasCount: res.newPersonasCount ?? 0 };
    } catch {
      notify('error', 'Não foi possível actualizar a inteligência. Verifique as permissões e a ligação.');
      return { newRecommendationsCount: 0, newPersonasCount: 0 };
    }
  };

  const resolveRecommendation = async (
    id: string,
    status: 'aplicada' | 'ignorada',
    outcome: 'positivo' | 'neutro' | 'negativo' | null = null,
    outcomeNotes = ''
  ) => {
    if (!dataset) return;
    if (mode === 'demo') {
      persistDemo({
        ...dataset,
        recommendations: dataset.recommendations.map((r) =>
          r.id === id
            ? { ...r, status, outcome, outcomeNotes, resolvedAt: new Date().toISOString() }
            : r
        ),
      });
      notify('success', 'Registo guardado no motor de aprendizagem.');
      return;
    }
    try {
      await apiJson(`/api/crm/recommendations/${id}`, 'PUT', { status, outcome, outcomeNotes });
      await reloadData();
      notify('success', 'Feedback comercial registado.');
    } catch {
      notify('error', 'Não foi possível guardar o resultado da recomendação. Actualize os dados e tente novamente.');
    }
  };

  const createReferral = async (data: Partial<Referral>): Promise<Referral | null> => {
    if (!dataset || !data.partnerContactId || !data.clientContactId) {
      notify('error', 'Seleccione o parceiro indicador e o cliente indicado.');
      return null;
    }
    const referralError = getPartnerReferralValidationError(
      dataset.contactRelationships,
      data.partnerContactId,
      data.clientContactId
    );
    if (referralError) {
      notify('error', referralError);
      return null;
    }
    const indicatedClient = dataset.contacts.find((contact) => contact.id === data.clientContactId && !contact.archived);
    if (!indicatedClient) {
      notify('error', 'Seleccione um cliente activo do espaço de trabalho.');
      return null;
    }
    if (mode === 'demo') {
      const ref: Referral = {
        id: makeId('ref'),
        workspaceId: dataset.workspace.id,
        partnerContactId: data.partnerContactId,
        clientContactId: data.clientContactId,
        saleId: data.saleId || null,
        ownerMemberId: data.ownerMemberId || dataset.currentMember.id,
        referralDate: data.referralDate || new Date().toISOString().slice(0, 10),
        stageStatus: data.stageStatus || 'indicado',
        notes: data.notes || '',
        createdAt: new Date().toISOString(),
      };
      persistDemo({
        ...dataset,
        referrals: [ref, ...dataset.referrals],
        auditLogs: [
          makeDemoAudit(dataset, 'Registou indicação comercial de parceiro', 'referral', ref.id),
          ...dataset.auditLogs,
        ],
      });
      notify('success', 'Indicação registada com atribuição ao parceiro.');
      return ref;
    }
    const created = await apiJson<Referral>('/api/crm/referrals', 'POST', data);
    await reloadData();
    notify('success', 'Indicação registada.');
    return created;
  };

  const updateReferral = async (id: string, patch: Partial<Referral>) => {
    if (!dataset) return;
    if (mode === 'demo') {
      persistDemo({
        ...dataset,
        referrals: dataset.referrals.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      });
      notify('success', 'Indicação actualizada.');
      return;
    }
    await apiJson(`/api/crm/referrals/${id}`, 'PUT', patch);
    await reloadData();
    notify('success', 'Indicação actualizada.');
  };

  const deleteReferral = async (id: string) => {
    if (!dataset) return;
    if (mode === 'demo') {
      persistDemo({
        ...dataset,
        referrals: dataset.referrals.filter((r) => r.id !== id),
      });
      notify('success', 'Indicação eliminada.');
      return;
    }
    await apiJson(`/api/crm/referrals/${id}`, 'DELETE');
    await reloadData();
    notify('success', 'Indicação eliminada.');
  };

  const createGoal = async (data: Partial<Goal>): Promise<Goal | null> => {
    if (!dataset || !data.title?.trim() || !data.metricKey) {
      notify('error', 'Preencha o título e o indicador da meta.');
      return null;
    }
    if (mode === 'demo') {
      const today = new Date().toISOString().slice(0, 10);
      const goal: Goal = {
        id: makeId('goal'),
        workspaceId: dataset.workspace.id,
        title: data.title.trim(),
        metricKey: data.metricKey,
        scope: data.scope || 'individual',
        ownerMemberId: data.ownerMemberId || null,
        partnerContactId: data.partnerContactId || null,
        teamName: data.teamName || '',
        targetValue: Number(data.targetValue) || 1,
        periodStart: data.periodStart || today,
        periodEnd: data.periodEnd || today,
        status: data.status || 'activa',
        notes: data.notes || '',
        createdAt: new Date().toISOString(),
      };
      persistDemo({ ...dataset, goals: [goal, ...dataset.goals] });
      notify('success', `Meta "${goal.title}" criada.`);
      return goal;
    }
    const created = await apiJson<Goal>('/api/crm/goals', 'POST', data);
    await reloadData();
    notify('success', 'Meta criada.');
    return created;
  };

  const updateGoal = async (id: string, patch: Partial<Goal>, reason?: string) => {
    if (!dataset) return;
    const substantiveKeys: (keyof Goal)[] = [
      'title', 'metricKey', 'scope', 'ownerMemberId', 'partnerContactId',
      'teamName', 'targetValue', 'periodStart', 'periodEnd',
    ];
    const hasSubstantiveChange = substantiveKeys.some((k) => patch[k] !== undefined);
    if (hasSubstantiveChange && !reason?.trim()) {
      notify('error', 'Indique o motivo da alteração da meta.');
      return;
    }
    if (mode === 'demo') {
      const goal = dataset.goals.find((g) => g.id === id);
      persistDemo({
        ...dataset,
        goals: dataset.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
        auditLogs: [
          makeDemoAudit(
            dataset,
            `Actualizou meta "${goal?.title ?? id}"${reason?.trim() ? ` — Motivo: ${reason.trim()}` : ''}`,
            'goal',
            id
          ),
          ...dataset.auditLogs,
        ],
      });
      notify('success', 'Meta actualizada.');
      return;
    }
    await apiJson(`/api/crm/goals/${id}`, 'PUT', { ...patch, reason });
    await reloadData();
    notify('success', 'Meta actualizada.');
  };

  const deleteGoal = async (id: string) => {
    if (!dataset) return;
    if (mode === 'demo') {
      persistDemo({
        ...dataset,
        goals: dataset.goals.filter((g) => g.id !== id),
      });
      notify('success', 'Meta removida.');
      return;
    }
    await apiJson(`/api/crm/goals/${id}`, 'DELETE');
    await reloadData();
    notify('success', 'Meta removida.');
  };

  const createScript = async (data: Partial<Script>) => {
    if (!dataset) return;
    if (mode === 'demo') {
      const scr: Script = {
        id: makeId('scr'),
        workspaceId: dataset.workspace.id,
        title: data.title || 'Novo Script',
        category: data.category || 'Primeiro contacto',
        objective: data.objective || '',
        channel: data.channel || 'WhatsApp',
        usageContext: data.usageContext || '',
        message: data.message || '',
        argumentsList: data.argumentsList || [],
        recommendedNextStep: data.recommendedNextStep || '',
        version: data.version || 1,
        usageCount: 0,
        successCount: 0,
        archived: false,
        createdAt: new Date().toISOString(),
      };
      persistDemo({ ...dataset, scripts: [scr, ...dataset.scripts] });
      notify('success', `Script "${scr.title}" guardado.`);
      return;
    }
    await apiJson('/api/crm/scripts', 'POST', data);
    await reloadData();
    notify('success', 'Script guardado.');
  };

  /** Cria vários scripts de uma vez (importação): 1 persistência, 1 toast. */
  const createScripts = async (items: Array<Partial<Script>>): Promise<number> => {
    if (items.length === 0) return 0;
    if (mode === 'demo') {
      // Lê do ref para não perder alterações persistidas logo antes.
      const current = datasetRef.current ?? dataset;
      if (!current) return 0;
      const created: Script[] = items.map((data) => ({
        id: makeId('scr'),
        workspaceId: current.workspace.id,
        title: data.title || 'Novo Script',
        category: data.category || 'Primeiro contacto',
        objective: data.objective || '',
        channel: data.channel || 'WhatsApp',
        usageContext: data.usageContext || '',
        message: data.message || '',
        argumentsList: data.argumentsList || [],
        recommendedNextStep: data.recommendedNextStep || '',
        version: 1,
        usageCount: 0,
        successCount: 0,
        archived: false,
        createdAt: new Date().toISOString(),
      }));
      persistDemo({ ...current, scripts: [...created, ...current.scripts] });
      notify('success', `${created.length} scripts importados.`);
      return created.length;
    }
    for (const item of items) {
      await apiJson('/api/crm/scripts', 'POST', item);
    }
    await reloadData();
    notify('success', `${items.length} scripts importados.`);
    return items.length;
  };

  const updateScript = async (id: string, patch: Partial<Script>) => {
    if (!dataset) return;
    if (mode === 'demo') {
      persistDemo({
        ...dataset,
        scripts: dataset.scripts.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      });
      notify('success', 'Script actualizado.');
      return;
    }
    await apiJson(`/api/crm/scripts/${id}`, 'PUT', patch);
    await reloadData();
    notify('success', 'Script actualizado.');
  };

  const createObjection = async (data: Partial<Objection>) => {
    if (!dataset) return;
    if (mode === 'demo') {
      const obj: Objection = {
        id: makeId('obj'),
        workspaceId: dataset.workspace.id,
        category: data.category || 'Preço',
        description: data.description || '',
        possibleReason: data.possibleReason || '',
        diagnosticQuestions: data.diagnosticQuestions || [],
        recommendedResponse: data.recommendedResponse || '',
        argumentsList: data.argumentsList || [],
        nextStep: data.nextStep || '',
        productId: data.productId || null,
        stageName: data.stageName || '',
        usageCount: 0,
        successCount: 0,
        createdAt: new Date().toISOString(),
      };
      persistDemo({ ...dataset, objections: [obj, ...dataset.objections] });
      notify('success', 'Objecção adicionada à base de respostas.');
      return;
    }
    await apiJson('/api/crm/objections', 'POST', data);
    await reloadData();
    notify('success', 'Objecção registada.');
  };

  const updateObjection = async (id: string, patch: Partial<Objection>) => {
    if (!dataset) return;
    if (mode === 'demo') {
      persistDemo({
        ...dataset,
        objections: dataset.objections.map((o) => (o.id === id ? { ...o, ...patch } : o)),
      });
      notify('success', 'Objecção actualizada.');
      return;
    }
    await apiJson(`/api/crm/objections/${id}`, 'PUT', patch);
    await reloadData();
    notify('success', 'Objecção actualizada.');
  };

  const logCommunication = async (data: Partial<CommunicationLog>): Promise<boolean> => {
    if (!dataset) return false;
    if (mode === 'demo') {
      const now = new Date().toISOString();
      const log: CommunicationLog = {
        id: makeId('log'),
        workspaceId: dataset.workspace.id,
        contactId: data.contactId || null,
        relationshipId: data.relationshipId || null,
        referralId: data.referralId || null,
        scriptId: data.scriptId || null,
        channel: data.channel || 'WhatsApp',
        direction: data.direction || 'saida',
        subject: data.subject || '',
        summary: data.summary || '',
        approach: data.approach || '',
        responseAt: data.responseAt || null,
        nextSteps: data.nextSteps || '',
        memberId: dataset.currentMember.id,
        dailyReportId: data.dailyReportId || null,
        outcome: data.outcome || 'neutro',
        occurredAt: data.occurredAt || now,
      };
      const contacts = data.contactId
        ? dataset.contacts.map((c) => (c.id === data.contactId ? { ...c, lastInteractionAt: now } : c))
        : dataset.contacts;
      persistDemo({ ...dataset, communicationLogs: [log, ...dataset.communicationLogs], contacts });
      notify('success', 'Interacção comercial registada.');
      return true;
    }
    try {
      await apiJson('/api/crm/logs', 'POST', data);
      await reloadData();
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Não foi possível registar o contacto.');
      return false;
    }
    notify('success', 'Interacção registada.');
    return true;
  };

  const localWorkDate = (date: string | Date = new Date()) => {
    const timezone = dataset?.workspace.timezone || 'Africa/Luanda';
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(date));
    const part = (name: string) => parts.find((item) => item.type === name)?.value || '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  };

  const updateCommunicationLog = async (id: string, patch: Partial<CommunicationLog>): Promise<boolean> => {
    if (!dataset) return false;
    const log = dataset.communicationLogs.find((item) => item.id === id);
    const responseOnlyUpdate = Object.keys(patch).length > 0 && Object.keys(patch).every((key) => key === 'responseAt' || key === 'outcome');
    if (!log || log.memberId !== dataset.currentMember.id || (log.dailyReportId && !responseOnlyUpdate)) {
      notify('error', 'Este contacto já foi enviado para revisão. Só é possível actualizar a resposta, ou editar contactos ainda não submetidos.');
      return false;
    }
    if (mode === 'demo') {
      persistDemo({ ...dataset, communicationLogs: dataset.communicationLogs.map((item) => item.id === id ? { ...item, ...patch } : item) });
      notify('success', 'Contacto actualizado.');
      return true;
    }
    try {
      await apiJson(`/api/crm/logs/${id}`, 'PUT', patch);
      await reloadData();
      notify('success', 'Contacto actualizado.');
    } catch (error) { notify('error', error instanceof Error ? error.message : 'Não foi possível actualizar o contacto.'); return false; }
    return true;
  };

  const recordAttendance = async (action: 'iniciar' | 'almoco' | 'regresso' | 'saida') => {
    if (!dataset) return;
    if (mode === 'demo') {
      const now = new Date().toISOString();
      const workDate = localWorkDate(now);
      const todaysRecords = dataset.attendanceRecords.filter((record) => record.memberId === dataset.currentMember.id && record.workDate === workDate);
      const current = todaysRecords.find((record) => !record.endedAt);
      if (action === 'iniciar') {
        if (todaysRecords.length) { notify('error', 'A jornada de hoje já foi iniciada.'); return; }
        const record = { id: makeId('att'), workspaceId: dataset.workspace.id, memberId: dataset.currentMember.id, workDate, startedAt: now, lunchStartedAt: null, lunchEndedAt: null, endedAt: null, createdAt: now };
        persistDemo({ ...dataset, attendanceRecords: [record, ...dataset.attendanceRecords] });
      } else if (!current) {
        notify('error', 'Inicie a jornada antes de registar esta marcação.'); return;
      } else if (action === 'almoco') {
        if (current.lunchStartedAt || current.endedAt) { notify('error', 'O intervalo de almoço já foi registado.'); return; }
        persistDemo({ ...dataset, attendanceRecords: dataset.attendanceRecords.map((record) => record.id === current.id ? { ...record, lunchStartedAt: now } : record) });
      } else if (action === 'regresso') {
        if (!current.lunchStartedAt || current.lunchEndedAt) { notify('error', 'Registe o início do almoço antes do regresso.'); return; }
        persistDemo({ ...dataset, attendanceRecords: dataset.attendanceRecords.map((record) => record.id === current.id ? { ...record, lunchEndedAt: now } : record) });
      } else {
        if (current.lunchStartedAt && !current.lunchEndedAt) { notify('error', 'Registe o regresso do almoço antes de terminar a jornada.'); return; }
        persistDemo({ ...dataset, attendanceRecords: dataset.attendanceRecords.map((record) => record.id === current.id ? { ...record, endedAt: now } : record) });
      }
      notify('success', action === 'iniciar' ? 'Jornada iniciada.' : action === 'almoco' ? 'Início do almoço registado.' : action === 'regresso' ? 'Regresso do almoço registado.' : 'Saída registada.');
      return;
    }
    try {
      await apiJson('/api/crm/attendance/punch', 'POST', { action });
      await reloadData();
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Não foi possível registar a marcação.');
      return;
    }
    notify('success', action === 'iniciar' ? 'Jornada iniciada.' : action === 'almoco' ? 'Início do almoço registado.' : action === 'regresso' ? 'Regresso do almoço registado.' : 'Saída registada.');
  };

  const submitPartnerDailyReport = async (workDate: string) => {
    if (!dataset) return;
    if (mode === 'demo') {
      if (dataset.partnerDailyReports.some((report) => report.memberId === dataset.currentMember.id && report.workDate === workDate && report.status !== 'devolvido')) {
        notify('error', 'Já existe um relatório submetido para esta data.'); return;
      }
      const now = new Date().toISOString();
      const report = { id: makeId('pdr'), workspaceId: dataset.workspace.id, memberId: dataset.currentMember.id, workDate, status: 'submetido' as const, submittedAt: now, reviewedAt: null, reviewedByMemberId: null, reviewNote: '' };
      const ownedLogs = dataset.communicationLogs.filter((log) => log.memberId === dataset.currentMember.id && localWorkDate(log.occurredAt) === workDate && !log.dailyReportId && log.relationshipId);
      persistDemo({ ...dataset, partnerDailyReports: [report, ...dataset.partnerDailyReports], communicationLogs: dataset.communicationLogs.map((log) => ownedLogs.some((item) => item.id === log.id) ? { ...log, dailyReportId: report.id } : log) });
      notify('success', 'Relatório enviado para aprovação.'); return;
    }
    try {
      await apiJson('/api/crm/partner-reports/submit', 'POST', { workDate });
      await reloadData();
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Não foi possível enviar o relatório.');
      return;
    }
    notify('success', 'Relatório enviado para aprovação.');
  };

  const reviewPartnerDailyReport = async (id: string, status: 'aprovado' | 'devolvido', reviewNote = '') => {
    if (!dataset) return;
    if (mode === 'demo') {
      const target = dataset.partnerDailyReports.find((item) => item.id === id);
      if (!target || target.memberId === dataset.currentMember.id) {
        notify('error', 'O relatório não está disponível para aprovação por este utilizador.'); return;
      }
      const now = new Date().toISOString();
      persistDemo({
        ...dataset,
        partnerDailyReports: dataset.partnerDailyReports.map((item) => item.id === id ? { ...item, status, reviewedAt: now, reviewedByMemberId: dataset.currentMember.id, reviewNote } : item),
        communicationLogs: status === 'devolvido' ? dataset.communicationLogs.map((log) => log.dailyReportId === id ? { ...log, dailyReportId: null } : log) : dataset.communicationLogs,
      });
      notify('success', status === 'aprovado' ? 'Relatório aprovado.' : 'Relatório devolvido para revisão.'); return;
    }
    try {
      await apiJson(`/api/crm/partner-reports/${id}/review`, 'PUT', { status, reviewNote });
      await reloadData();
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Não foi possível rever o relatório.');
      return;
    }
    notify('success', status === 'aprovado' ? 'Relatório aprovado.' : 'Relatório devolvido para revisão.');
  };

  const createProduct = async (data: Partial<Product>) => {
    if (!dataset) return;
    if (mode === 'demo') {
      const prod: Product = {
        id: makeId('prod'),
        workspaceId: dataset.workspace.id,
        name: data.name || 'Novo Serviço',
        code: data.code || '',
        category: data.category || 'Geral',
        businessArea: data.businessArea || '',
        itemType: data.itemType || 'servico',
        description: data.description || '',
        price: Number(data.price) || 0,
        cost: Number(data.cost) || 0,
        currency: data.currency || dataset.workspace.currency,
        status: data.status || 'activo',
        commercialConditions: data.commercialConditions || '',
        createdAt: new Date().toISOString(),
      };
      persistDemo({ ...dataset, products: [prod, ...dataset.products] });
      notify('success', `"${prod.name}" adicionado ao catálogo.`);
      return;
    }
    await apiJson('/api/crm/products', 'POST', data);
    await reloadData();
    notify('success', 'Produto/serviço registado.');
  };

  const updateProduct = async (id: string, patch: Partial<Product>) => {
    if (!dataset) return;
    if (mode === 'demo') {
      persistDemo({
        ...dataset,
        products: dataset.products.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      });
      notify('success', 'Produto/serviço actualizado.');
      return;
    }
    await apiJson(`/api/crm/products/${id}`, 'PUT', patch);
    await reloadData();
    notify('success', 'Produto/serviço actualizado.');
  };

  const createTask = async (data: Partial<Task>) => {
    if (!dataset) return;
    if (mode === 'demo') {
      const task: Task = {
        id: makeId('task'),
        workspaceId: dataset.workspace.id,
        title: data.title || 'Nova tarefa',
        description: data.description || '',
        taskType: data.taskType || 'seguimento',
        dueDate: data.dueDate || new Date().toISOString().slice(0, 10),
        dueTime: data.dueTime || '09:00',
        priority: data.priority || 'media',
        status: data.status || 'pendente',
        ownerMemberId: data.ownerMemberId || dataset.currentMember.id,
        contactId: data.contactId || null,
        relationshipId: data.relationshipId || null,
        referralId: data.referralId || null,
        completedAt: null,
        createdAt: new Date().toISOString(),
      };
      persistDemo({ ...dataset, tasks: [task, ...dataset.tasks] });
      notify('success', 'Tarefa agendada.');
      return;
    }
    await apiJson('/api/crm/tasks', 'POST', data);
    await reloadData();
    notify('success', 'Tarefa criada.');
  };

  // Criação em lote — ex.: uma tarefa para cada contacto de uma importação de CSV.
  const createTasks = async (items: Array<Partial<Task>>): Promise<number> => {
    if (items.length === 0) return 0;
    if (mode === 'demo') {
      // Lê do ref para não perder alterações persistidas logo antes (ex.: importação).
      const current = datasetRef.current ?? dataset;
      if (!current) return 0;
      const created: Task[] = items.map((data) => ({
        id: makeId('task'),
        workspaceId: current.workspace.id,
        title: data.title || 'Nova tarefa',
        description: data.description || '',
        taskType: data.taskType || 'seguimento',
        dueDate: data.dueDate || new Date().toISOString().slice(0, 10),
        dueTime: data.dueTime || '09:00',
        priority: data.priority || 'media',
        status: data.status || 'pendente',
        ownerMemberId: data.ownerMemberId || current.currentMember.id,
        contactId: data.contactId || null,
        relationshipId: data.relationshipId || null,
        referralId: data.referralId || null,
        completedAt: null,
        createdAt: new Date().toISOString(),
      }));
      persistDemo({ ...current, tasks: [...created, ...current.tasks] });
      notify('success', `${created.length} tarefas criadas.`);
      return created.length;
    }
    for (const item of items) {
      await apiJson('/api/crm/tasks', 'POST', item);
    }
    await reloadData();
    notify('success', `${items.length} tarefas criadas.`);
    return items.length;
  };

  const updateTask = async (id: string, patch: Partial<Task>) => {
    if (!dataset) return;
    if (mode === 'demo') {
      persistDemo({
        ...dataset,
        notifications: patch.status === 'concluida' || patch.status === 'cancelada'
          ? dataset.notifications.map((notification) =>
              notification.linkModule === 'tasks' && notification.linkRecordId === id
                ? { ...notification, isRead: true }
                : notification
            )
          : dataset.notifications,
        tasks: dataset.tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                ...patch,
                completedAt:
                  patch.status !== undefined
                    ? patch.status === 'concluida'
                      ? new Date().toISOString()
                      : null
                    : t.completedAt,
              }
            : t
        ),
      });
      notify('success', 'Tarefa actualizada.');
      return;
    }
    await apiJson(`/api/crm/tasks/${id}`, 'PUT', patch);
    await reloadData();
    notify('success', 'Tarefa actualizada.');
  };

  const createSale = async (data: Partial<Sale>) => {
    if (!dataset) return;
    const items = data.items ?? [];
    const grossAmount = items.length > 0 ? items.reduce((s, i) => s + i.quantity * i.unitPrice, 0) : Number(data.grossAmount) || 0;
    const discountAmount = Number(data.discountAmount) || 0;
    const finalAmount = Math.max(0, grossAmount - discountAmount);
    if (mode === 'demo') {
      const resolvedReferredBy = data.referredByContactId || null;

      const sale: Sale = {
        id: makeId('sale'),
        workspaceId: dataset.workspace.id,
        saleNumber: data.saleNumber || `VND-${new Date().getFullYear()}-${String(dataset.sales.length + 1).padStart(3, '0')}`,
        contactId: data.contactId || '',
        referredByContactId: resolvedReferredBy,
        grossAmount,
        discountAmount,
        finalAmount,
        paidAmount: 0,
        currency: data.currency || dataset.workspace.currency,
        saleDate: data.saleDate || new Date().toISOString().slice(0, 10),
        ownerMemberId: data.ownerMemberId || dataset.currentMember.id,
        status: 'pendente',
        notes: data.notes || '',
        items,
        createdAt: new Date().toISOString(),
      };

      const nextReferrals = dataset.referrals.map((r) => {
        const matchByPartnerClient =
          resolvedReferredBy &&
          r.partnerContactId === resolvedReferredBy &&
          r.clientContactId === sale.contactId &&
          r.stageStatus !== 'concretizada';
        if (matchByPartnerClient) {
          return {
            ...r,
            saleId: sale.id,
            stageStatus: 'concretizada' as const,
          };
        }
        return r;
      });

      persistDemo({
        ...dataset,
        sales: [sale, ...dataset.sales],
        referrals: nextReferrals,
        notifications: [
          makeDemoNotification(
            dataset,
            `Nova venda registada: ${sale.saleNumber}`,
            `Venda no valor de ${finalAmount} ${sale.currency} criada.`,
            'venda',
            'sales',
            sale.id
          ),
          ...dataset.notifications,
        ],
      });
      notify('success', `Venda ${sale.saleNumber} registada.`);
      return;
    }
    await apiJson('/api/crm/sales', 'POST', data);
    await reloadData();
    notify('success', 'Venda registada.');
  };

  const registerPayment = async (data: Partial<Payment>) => {
    if (!dataset || !data.saleId || !data.amount || data.amount <= 0) {
      notify('error', 'Indique uma venda e um valor positivo.');
      return;
    }
    if (mode === 'demo') {
      const payment: Payment = {
        id: makeId('pay'),
        workspaceId: dataset.workspace.id,
        saleId: data.saleId,
        amount: Number(data.amount),
        paymentDate: data.paymentDate || new Date().toISOString().slice(0, 10),
        method: data.method || 'transferencia',
        reference: data.reference || '',
        notes: data.notes || '',
        createdAt: new Date().toISOString(),
      };
      let targetSaleNumber = '';
      let becamePaid = false;
      const updatedSales = dataset.sales.map((s) => {
        if (s.id !== data.saleId) return s;
        targetSaleNumber = s.saleNumber;
        const paid = s.paidAmount + payment.amount;
        const status: Sale['status'] = paid >= s.finalAmount ? 'pago' : paid > 0 ? 'parcial' : 'pendente';
        becamePaid = status === 'pago';
        return { ...s, paidAmount: paid, status };
      });
      const nextNotifications = becamePaid
        ? [
            makeDemoNotification(
              dataset,
              `Venda ${targetSaleNumber} totalmente liquidada`,
              `Pagamento de ${payment.amount} concluiu o saldo desta venda.`,
              'venda',
              'sales',
              data.saleId
            ),
            ...dataset.notifications,
          ]
        : dataset.notifications;
      persistDemo({
        ...dataset,
        payments: [payment, ...dataset.payments],
        sales: updatedSales,
        auditLogs: [
          makeDemoAudit(
            dataset,
            `Registou pagamento de ${payment.amount} na venda ${targetSaleNumber}`,
            'payment',
            payment.id
          ),
          ...dataset.auditLogs,
        ],
        notifications: nextNotifications,
      });
      notify('success', 'Pagamento registado com sucesso.');
      return;
    }
    await apiJson('/api/crm/payments', 'POST', data);
    await reloadData();
    notify('success', 'Pagamento registado.');
  };

  const updateSale = async (id: string, patch: Partial<Sale> & { items?: Sale['items'] }) => {
    if (!dataset) return;
    const existing = dataset.sales.find((s) => s.id === id);
    if (!existing) return;
    if (mode === 'demo') {
      if (existing.status === 'cancelada') {
        notify('error', 'Não é possível editar uma venda cancelada.');
        return;
      }
      if (patch.status === 'cancelada') {
        if (existing.paidAmount > 0) {
          notify('error', 'A venda tem pagamentos registados. Remova-os antes de cancelar.');
          return;
        }
        persistDemo({
          ...dataset,
          sales: dataset.sales.map((s) => (s.id === id ? { ...s, status: 'cancelada' as const } : s)),
          referrals: dataset.referrals.map((r) =>
            r.saleId === id ? { ...r, saleId: null, stageStatus: 'em_negociacao' as const } : r
          ),
        });
        notify('success', `Venda ${existing.saleNumber} cancelada.`);
        return;
      }
      if (existing.paidAmount > 0) {
        notify('error', 'A venda já tem pagamentos registados e não pode ser editada.');
        return;
      }
      const items = patch.items;
      const grossAmount = items && items.length > 0
        ? items.reduce((sum, i) => sum + (Number(i.quantity) || 1) * (Number(i.unitPrice) || 0), 0)
        : existing.grossAmount;
      const discountAmount = patch.discountAmount ?? existing.discountAmount;
      const finalAmount = Math.max(0, grossAmount - discountAmount);
      persistDemo({
        ...dataset,
        sales: dataset.sales.map((s) =>
          s.id === id
            ? {
                ...s,
                ...patch,
                grossAmount,
                discountAmount,
                finalAmount,
                paidAmount: 0,
                status: finalAmount <= 0 ? ('pago' as const) : ('pendente' as const),
                items: items ?? s.items,
              }
            : s
        ),
      });
      notify('success', `Venda ${existing.saleNumber} actualizada.`);
      return;
    }
    await apiJson(`/api/crm/sales/${id}`, 'PUT', patch);
    await reloadData();
    notify('success', 'Venda actualizada.');
  };

  const deletePayment = async (id: string) => {
    if (!dataset) return;
    if (mode === 'demo') {
      const payment = dataset.payments.find((p) => p.id === id);
      if (!payment) return;
      const updatedSales = dataset.sales.map((s) => {
        if (s.id !== payment.saleId) return s;
        const paid = Math.max(0, s.paidAmount - payment.amount);
        const status: Sale['status'] = paid >= s.finalAmount ? 'pago' : paid > 0 ? 'parcial' : 'pendente';
        return { ...s, paidAmount: paid, status };
      });
      persistDemo({
        ...dataset,
        payments: dataset.payments.filter((p) => p.id !== id),
        sales: updatedSales,
      });
      notify('success', 'Pagamento removido.');
      return;
    }
    await apiJson(`/api/crm/payments/${id}`, 'DELETE');
    await reloadData();
    notify('success', 'Pagamento removido.');
  };

  const createCommissionWithdrawal = async (data: Partial<CommissionWithdrawal>): Promise<CommissionWithdrawal | null> => {
    if (!dataset || !data.partnerContactId) {
      notify('error', 'Seleccione o parceiro.');
      return null;
    }
    const withdrawals = dataset.commissionWithdrawals ?? [];
    const isFirst = isFirstCommissionWithdrawal(withdrawals, data.partnerContactId);
    const available = getPartnerAvailableBalance(dataset.sales, dataset.commissionPayments, withdrawals, data.partnerContactId);
    // Fase 1: requisição simples — sem dados A–D (esses só no passo pré-pagamento).
    const validationError = getWithdrawalRequestValidationError(
      { ...data, partnerContactId: data.partnerContactId as string, amount: Number(data.amount) || 0 },
      { isFirstWithdrawal: false, availableBalance: available }
    );
    if (validationError) {
      notify('error', validationError);
      return null;
    }
    if (mode === 'demo') {
      const withdrawal: CommissionWithdrawal = {
        id: makeId('saque'),
        workspaceId: dataset.workspace.id,
        partnerContactId: data.partnerContactId,
        amount: Number(data.amount) || 0,
        availableBalanceAtRequest: available,
        status: 'pendente',
        isFirstWithdrawal: isFirst,
        requestDate: data.requestDate || new Date().toISOString().slice(0, 10),
        requestedByMemberId: data.requestedByMemberId || dataset.currentMember.id,
        fullNameIdentity: data.fullNameIdentity || '',
        birthDate: data.birthDate || '',
        biNumber: data.biNumber || '',
        biIssueDate: data.biIssueDate || '',
        biExpiryDate: data.biExpiryDate || '',
        province: data.province || '',
        municipality: data.municipality || '',
        address: data.address || '',
        phone: data.phone || '',
        whatsapp: data.whatsapp || '',
        email: data.email || '',
        payoutMethod: data.payoutMethod || 'transferencia',
        accountHolder: data.accountHolder || '',
        bankName: data.bankName || '',
        accountNumber: data.accountNumber || '',
        iban: data.iban || '',
        multicaixaPhone: data.multicaixaPhone || '',
        partnerPhotoName: data.partnerPhotoName || '',
        partnerPhotoPath: data.partnerPhotoPath || '',
        partnerPhotoDataUrl: data.partnerPhotoDataUrl || '',
        biDocumentName: data.biDocumentName || '',
        biDocumentDataUrl: data.biDocumentDataUrl || '',
        biDocumentPath: data.biDocumentPath || '',
        truthConfirmed: Boolean(data.truthConfirmed),
        termsAccepted: Boolean(data.termsAccepted),
        paymentDate: '',
        paymentReference: '',
        paymentMethod: 'transferencia',
        paymentProofName: '',
        paymentProofDataUrl: '',
        paymentProofPath: '',
        associatedSaleIds: [],
        confirmedByMemberId: null,
        confirmedAt: '',
        commissionPaymentId: null,
        notes: data.notes || '',
        createdAt: new Date().toISOString(),
      };
      // Reutiliza os dados já completados anteriormente (sem formulário nesta fase).
      const priorKyc = [...withdrawals]
        .filter((w) => w.partnerContactId === withdrawal.partnerContactId && w.biNumber)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      if (priorKyc) {
        Object.assign(withdrawal, {
          fullNameIdentity: priorKyc.fullNameIdentity,
          birthDate: priorKyc.birthDate,
          biNumber: priorKyc.biNumber,
          biIssueDate: priorKyc.biIssueDate,
          biExpiryDate: priorKyc.biExpiryDate,
          province: priorKyc.province,
          municipality: priorKyc.municipality,
          address: priorKyc.address,
          phone: priorKyc.phone,
          whatsapp: priorKyc.whatsapp,
          email: priorKyc.email,
          payoutMethod: priorKyc.payoutMethod,
          accountHolder: priorKyc.accountHolder,
          bankName: priorKyc.bankName,
          accountNumber: priorKyc.accountNumber,
          iban: priorKyc.iban,
          multicaixaPhone: priorKyc.multicaixaPhone,
          partnerPhotoName: priorKyc.partnerPhotoName || '',
          partnerPhotoPath: priorKyc.partnerPhotoPath || '',
          partnerPhotoDataUrl: priorKyc.partnerPhotoDataUrl || '',
          biDocumentName: priorKyc.biDocumentName,
          biDocumentDataUrl: priorKyc.biDocumentDataUrl,
          biDocumentPath: priorKyc.biDocumentPath || '',
          truthConfirmed: priorKyc.truthConfirmed,
          termsAccepted: priorKyc.termsAccepted,
        });
      }
      persistDemo({ ...dataset, commissionWithdrawals: [withdrawal, ...withdrawals] });
      notify('success', 'Requisição de saque registada. Aguarda confirmação do pagamento.');
      return withdrawal;
    }
    try {
      const created = await apiJson<CommissionWithdrawal>('/api/crm/commission-withdrawals', 'POST', { ...data, isFirstWithdrawal: isFirst });
      await reloadData();
      notify('success', 'Requisição de saque registada. Aguarda confirmação do pagamento.');
      return created;
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Erro ao registar a requisição de saque.');
      return null;
    }
  };

  // Fase 2 (pré-pagamento): completar os dados A–D. NÃO marca como pago.
  const completeCommissionWithdrawalKyc = async (id: string, data: Partial<CommissionWithdrawal>): Promise<CommissionWithdrawal | null> => {
    if (!dataset) return null;
    const target = (dataset.commissionWithdrawals ?? []).find((w) => w.id === id);
    if (!target || (target.status !== 'pendente' && target.status !== 'validada')) {
      notify('error', 'Requisição não encontrada ou já processada.');
      return null;
    }
    const validationError = getWithdrawalRequestValidationError(
      { ...data, partnerContactId: target.partnerContactId, amount: target.amount },
      { isFirstWithdrawal: true, availableBalance: target.amount }
    );
    if (validationError) {
      notify('error', validationError);
      return null;
    }
    if (mode === 'demo') {
      const updated: CommissionWithdrawal = {
        ...target,
        status: 'validada',
        fullNameIdentity: data.fullNameIdentity || '',
        birthDate: data.birthDate || '',
        biNumber: data.biNumber || '',
        biIssueDate: data.biIssueDate || '',
        biExpiryDate: data.biExpiryDate || '',
        province: data.province || '',
        municipality: data.municipality || '',
        address: data.address || '',
        phone: data.phone || '',
        whatsapp: data.whatsapp || '',
        email: data.email || '',
        payoutMethod: data.payoutMethod || 'transferencia',
        accountHolder: data.accountHolder || '',
        bankName: data.bankName || '',
        accountNumber: data.accountNumber || '',
        iban: data.iban || '',
        multicaixaPhone: data.multicaixaPhone || '',
        partnerPhotoName: data.partnerPhotoName || target.partnerPhotoName || '',
        partnerPhotoPath: data.partnerPhotoPath || target.partnerPhotoPath || '',
        partnerPhotoDataUrl: data.partnerPhotoDataUrl || target.partnerPhotoDataUrl || '',
        biDocumentName: data.biDocumentName || '',
        biDocumentDataUrl: data.biDocumentDataUrl || '',
        biDocumentPath: data.biDocumentPath || target.biDocumentPath || '',
        truthConfirmed: Boolean(data.truthConfirmed),
        termsAccepted: Boolean(data.termsAccepted),
      };
      persistDemo({
        ...dataset,
        commissionWithdrawals: (dataset.commissionWithdrawals ?? []).map((w) => (w.id === id ? updated : w)),
      });
      notify('success', 'Dados completos. A requisição aguarda agora o registo do pagamento.');
      return updated;
    }
    try {
      const updated = await apiJson<CommissionWithdrawal>(`/api/crm/commission-withdrawals/${id}/kyc-details`, 'PUT', data);
      await reloadData();
      notify('success', 'Dados completos. A requisição aguarda agora o registo do pagamento.');
      return updated;
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Erro ao guardar os dados do saque.');
      return null;
    }
  };

  const confirmCommissionWithdrawal = async (id: string, data: Partial<CommissionWithdrawal>): Promise<CommissionWithdrawal | null> => {
    if (!dataset) return null;
    const target = (dataset.commissionWithdrawals ?? []).find((w) => w.id === id);
    if (!target || (target.status !== 'pendente' && target.status !== 'validada')) {
      notify('error', 'Requisição não encontrada ou já processada.');
      return null;
    }
    if (!data.paymentReference?.trim()) {
      notify('error', 'Indique o código/referência do pagamento.');
      return null;
    }
    if (mode === 'demo') {
      const payment: CommissionPayment = {
        id: makeId('comp'),
        workspaceId: dataset.workspace.id,
        partnerContactId: target.partnerContactId,
        saleId: (data.associatedSaleIds && data.associatedSaleIds.length === 1) ? data.associatedSaleIds[0] : null,
        amount: target.amount,
        paymentDate: data.paymentDate || new Date().toISOString().slice(0, 10),
        method: data.paymentMethod || (target.payoutMethod === 'multicaixa_express' ? 'multicaixa' : 'transferencia'),
        reference: data.paymentReference || '',
        notes: data.notes || `Saque ${target.id} confirmado${data.paymentProofName ? ` · Comprovativo: ${data.paymentProofName}` : ''}`,
        paidByMemberId: dataset.currentMember.id,
        createdAt: new Date().toISOString(),
      };
      const confirmed: CommissionWithdrawal = {
        ...target,
        status: 'paga',
        paymentDate: payment.paymentDate,
        paymentReference: payment.reference,
        paymentMethod: payment.method,
        paymentProofName: data.paymentProofName || '',
        paymentProofDataUrl: data.paymentProofDataUrl || '',
        paymentProofPath: data.paymentProofPath || '',
        associatedSaleIds: data.associatedSaleIds ?? [],
        confirmedByMemberId: dataset.currentMember.id,
        confirmedAt: new Date().toISOString(),
        commissionPaymentId: payment.id,
        notes: data.notes || target.notes,
      };
      persistDemo({
        ...dataset,
        commissionPayments: [payment, ...dataset.commissionPayments],
        commissionWithdrawals: (dataset.commissionWithdrawals ?? []).map((w) => (w.id === id ? confirmed : w)),
      });
      notify('success', 'Pagamento do saque confirmado.');
      return confirmed;
    }
    try {
      const confirmed = await apiJson<CommissionWithdrawal>(`/api/crm/commission-withdrawals/${id}/confirm`, 'PUT', data);
      await reloadData();
      notify('success', 'Pagamento do saque confirmado.');
      return confirmed;
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Erro ao confirmar o pagamento.');
      return null;
    }
  };

  const cancelCommissionWithdrawal = async (id: string, notes?: string) => {
    if (!dataset) return;
    if (mode === 'demo') {
      persistDemo({
        ...dataset,
        commissionWithdrawals: (dataset.commissionWithdrawals ?? []).map((w) =>
          w.id === id && (w.status === 'pendente' || w.status === 'validada') ? { ...w, status: 'cancelada' as const, notes: notes || w.notes } : w
        ),
      });
      notify('success', 'Requisição de saque cancelada.');
      return;
    }
    try {
      await apiJson(`/api/crm/commission-withdrawals/${id}/cancel`, 'PUT', { notes: notes || '' });
      await reloadData();
      notify('success', 'Requisição de saque cancelada.');
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Erro ao cancelar a requisição.');
    }
  };

  const markAllNotificationsRead = async () => {
    if (!dataset) return;
    if (mode === 'demo') {
      persistDemo({
        ...dataset,
        notifications: dataset.notifications.map((n) => ({ ...n, isRead: true })),
      });
      return;
    }
    await apiJson('/api/crm/notifications/read-all', 'PUT');
    setDataset((current) => current ? {
      ...current,
      notifications: current.notifications.map((notification) => ({ ...notification, isRead: true })),
    } : current);
    setStoredNotificationUnreadCount(0);
  };

  const notificationUnreadCount = mode === 'demo'
    ? (dataset?.notifications ?? []).filter((notification) => !notification.isRead).length
    : storedNotificationUnreadCount;
  const notificationHasMore = mode === 'demo' ? false : storedNotificationHasMore;

  useEffect(() => {
    if (mode !== 'authenticated') return;
    const allowedModules: AppModuleId[] = [
      'dashboard', 'contacts', 'partners', 'intelligence',
      'market_analysis', 'recommendations', 'sales', 'goals', 'scripts', 'objections', 'interactions', 'tasks', 'calendar',
      'products', 'reports', 'users', 'settings', 'help',
    ];
    const openTarget = (href: string) => {
      try {
        const target = new URL(href, window.location.origin);
        if (target.origin !== window.location.origin) return;
        const module = target.searchParams.get('notificationModule') as AppModuleId | null;
        const recordId = target.searchParams.get('notificationRecordId');
        const notificationId = target.searchParams.get('notificationId');
        if (module && allowedModules.includes(module)) {
          setActiveModule(module);
          if (module === 'contacts' && recordId) setSelectedContactId(recordId);
          if (recordId) setNotificationTarget({ module, recordId, notificationId: notificationId || '' });
        }
        if (notificationId) void markNotificationRead(notificationId).catch((error) => console.warn('[notifications] Could not mark opened push as read.', error));
        target.searchParams.delete('notificationModule');
        target.searchParams.delete('notificationRecordId');
        target.searchParams.delete('notificationId');
        window.history.replaceState({}, document.title, `${target.pathname}${target.search}${target.hash}`);
      } catch {
        // Ignore malformed service-worker navigation messages.
      }
    };
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'sci-notification-click' && typeof event.data.url === 'string') openTarget(event.data.url);
    };
    navigator.serviceWorker?.addEventListener('message', onMessage);
    if (window.location.search.includes('notificationModule=')) openTarget(window.location.href);
    return () => navigator.serviceWorker?.removeEventListener('message', onMessage);
  }, [mode, dataset?.workspace.id]);

  return (
    <CRMContext.Provider
      value={{
        mode,
        workspaceError,
        user,
        dataset,
        activeModule,
        setActiveModule,
        selectedContactId,
        setSelectedContactId,
        notificationTarget,
        openNotificationTarget,
        clearNotificationTarget,
        globalSearch,
        setGlobalSearch,
        toasts,
        notify,
        dismissToast,
        can,
        loginWithEmail,
        signUpWithEmail: registerWithEmail,
        requestPasswordReset: sendPasswordResetEmail,
        resetPassword,
        finishPasswordReset,
        enterDemoMode,
        exitSession,
        resetDemoData,
        reloadData,
        updateWorkspace,
        updateOwnProfile,
        inviteMember,
        updateMember,
        registerTeamMember,
        createContact,
        updateContact,
        deleteContact,
        importContacts,
        createRelationship,
        updateRelationship,
        deleteRelationship,
        activatePartner,
        runIntelligenceRefresh,
        resolveRecommendation,
        createReferral,
        updateReferral,
        deleteReferral,
        createGoal,
        updateGoal,
        deleteGoal,
        createScript,
        createScripts,
        updateScript,
        createObjection,
        updateObjection,
        logCommunication,
        updateCommunicationLog,
        recordAttendance,
        submitPartnerDailyReport,
        reviewPartnerDailyReport,
        createProduct,
        updateProduct,
        createTask,
        createTasks,
        updateTask,
        createSale,
        updateSale,
        registerPayment,
        deletePayment,
        createCommissionWithdrawal,
        completeCommissionWithdrawalKyc,
        confirmCommissionWithdrawal,
        cancelCommissionWithdrawal,
        markAllNotificationsRead,
        notificationUnreadCount,
        notificationHasMore,
        loadMoreNotifications,
        refreshNotifications,
        markNotificationRead,
        getNotificationSettings,
        updateNotificationPreference,
        savePushSubscription,
        removePushSubscription,
      }}
    >
      {children}
    </CRMContext.Provider>
  );
}

export function useCRM() {
  const ctx = useContext(CRMContext);
  if (!ctx) throw new Error('useCRM deve ser utilizado dentro de CRMProvider.');
  return ctx;
}
