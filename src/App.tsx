import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CRMProvider, useCRM } from './app/providers/CRMProvider';
import { getWorkspaceRelationshipTypes } from './modules/intelligence/engine';
import { AuthGate } from './modules/auth/AuthGate';
import { PasswordResetPage } from './modules/auth/PasswordResetPage';
import { PublicWithdrawalKycPage } from './modules/sales/PublicWithdrawalKycPage';
import { Sidebar } from './components/navigation/Sidebar';
import { TopBar } from './components/navigation/TopBar';
import { BottomNav } from './components/navigation/BottomNav';
import { DashboardPage } from './modules/dashboard/DashboardPage';
import { ContactsPage } from './modules/contacts/ContactsPage';
import { IntelligencePages } from './modules/intelligence/IntelligencePages';
import { CommunicationPage } from './modules/communication/CommunicationPage';
import { OperationsPage } from './modules/operations/OperationsPage';
import { CommercialDocsPage } from './modules/sales/CommercialDocsPage';
import { AdminPages } from './modules/admin/AdminPages';
import { HelpPage } from './modules/help/HelpPage';
import { PartnersPage } from './modules/partners/PartnersPage';
import { GoalsPage } from './modules/goals/GoalsPage';
import { AttendancePage } from './modules/attendance/AttendancePage';
import { TeamPage } from './modules/team/TeamPage';
import { FieldLabel, GhostButton, Modal, PrimaryButton, SaveFeedbackModal, inputClassName, type SaveFeedbackStatus } from './components/ui/Primitives';
import { UpdateNotifier } from './components/UpdateNotifier';
import { useAppUpdate } from './hooks/useAppUpdate';
import { ALL_PERMISSIONS, getEffectivePermissions, ROLE_LABELS } from './lib/rbac';
import type { AppModuleId, PermissionKey } from './types/crm';
import { getModuleFromPathname } from './types/crm';

const MODULE_PERMISSION: Partial<Record<AppModuleId, PermissionKey>> = {
  contacts: 'contacts.view',
  partners: 'partners.view',
  intelligence: 'intelligence.view',
  market_analysis: 'intelligence.view',
  recommendations: 'intelligence.view',
  sales: 'sales.view',
  goals: 'goals.view',
  scripts: 'intelligence.view',
  objections: 'intelligence.view',
  interactions: 'contacts.view',
  tasks: 'contacts.view',
  calendar: 'contacts.view',
  products: 'sales.view',
  reports: 'reports.view',
  users: 'users.manage',
  settings: 'settings.manage',
  attendance: 'attendance.view',
  team: 'team.view_results',
};

function ModuleRouter({ scrollContainerRef }: { scrollContainerRef: React.RefObject<HTMLDivElement | null> }) {
  const { activeModule, can, setActiveModule } = useCRM();

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [activeModule, scrollContainerRef]);

  if (typeof window !== 'undefined' && !getModuleFromPathname(window.location.pathname)) {
    return (
      <section className="m-6 rounded-xl border border-[#E8EBEF] bg-white p-6" role="alert">
        <h1 className="text-lg font-bold text-[#172B4D]">Página não encontrada</h1>
        <p className="mt-2 text-sm text-[#5E6C84]">O endereço não corresponde a uma secção deste CRM.</p>
        <button type="button" className="mt-4 rounded-lg bg-[#172B4D] px-4 py-2 text-sm font-medium text-white" onClick={() => setActiveModule('dashboard')}>
          Voltar ao painel
        </button>
      </section>
    );
  }

  const requiredPermission = MODULE_PERMISSION[activeModule];
  if (requiredPermission && !can(requiredPermission)) {
    return (
      <section className="m-6 rounded-xl border border-[#E8EBEF] bg-white p-6" role="alert">
        <h1 className="text-lg font-bold text-[#172B4D]">Acesso não autorizado</h1>
        <p className="mt-2 text-sm text-[#5E6C84]">O seu perfil não tem permissão para abrir esta secção.</p>
        <button type="button" className="mt-4 rounded-lg bg-[#172B4D] px-4 py-2 text-sm font-medium text-white" onClick={() => setActiveModule('dashboard')}>
          Voltar ao painel
        </button>
      </section>
    );
  }

  switch (activeModule as AppModuleId) {
    case 'dashboard':
      return <DashboardPage />;
    case 'contacts':
      return <ContactsPage />;
    case 'partners':
      return <PartnersPage />;
    case 'intelligence':
      return <IntelligencePages modeView="intelligence" />;
    case 'market_analysis':
      return <IntelligencePages modeView="market_analysis" />;
    case 'recommendations':
      return <IntelligencePages modeView="recommendations" />;
    case 'sales':
      return <CommercialDocsPage modeView="sales" />;
    case 'goals':
      return <GoalsPage />;
    case 'attendance':
      return <AttendancePage />;
    case 'team':
      return <TeamPage />;
    case 'scripts':
      return <CommunicationPage modeView="scripts" />;
    case 'objections':
      return <CommunicationPage modeView="objections" />;
    case 'interactions':
      return <CommunicationPage modeView="interactions" />;
    case 'tasks':
      return <OperationsPage modeView="tasks" />;
    case 'calendar':
      return <OperationsPage modeView="calendar" />;
    case 'products':
      return <OperationsPage modeView="products" />;
    case 'reports':
      return <AdminPages modeView="reports" />;
    case 'users':
      return <AdminPages modeView="users" />;
    case 'settings':
      return <AdminPages modeView="settings" />;
    case 'help':
      return <HelpPage />;
    default:
      return <DashboardPage />;
  }
}

function CRMShell() {
  const {
    mode,
    workspaceError,
    user,
    dataset,
    toasts,
    notify,
    dismissToast,
    createContact,
    setActiveModule,
    reloadData,
    exitSession,
  } = useCRM();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem('sci.sidebar.collapsed') === '1'
  );
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia('(min-width: 1024px)').matches
  );
  const sidebarRail = sidebarCollapsed && isDesktop;
  const [profileOpen, setProfileOpen] = useState(false);
  const [quickAction, setQuickAction] = useState<'contact' | 'task' | null>(null);
  const mainScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    localStorage.setItem('sci.sidebar.collapsed', sidebarCollapsed ? '1' : '0');
  }, [sidebarCollapsed]);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const [quickContact, setQuickContact] = useState({
    fullName: '',
    phone: '',
    email: '',
    sector: '',
    jobTitle: '',
    category: 'potencial_cliente',
  });
  const [quickContactFeedback, setQuickContactFeedback] = useState<SaveFeedbackStatus | null>(null);
  const [quickContactFeedbackError, setQuickContactFeedbackError] = useState('');
  const quickContactSavingRef = useRef(false);
  const appUpdate = useAppUpdate();

  if (mode === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm font-medium text-[#172B4D]">
        A inicializar SCI — CRM Comercial Inteligente...
      </div>
    );
  }

  if (mode === 'password_reset') {
    return <PasswordResetPage />;
  }

  if (mode === 'workspace_error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8FA] px-4 text-[#252A34]">
        <section className="w-full max-w-lg rounded-2xl border border-[#E8EBEF] bg-white p-7 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FEF2F2] text-lg font-bold text-[#991B1B]">!</div>
          <h1 className="mt-4 text-xl font-bold text-[#172B4D]">Sessão iniciada, workspace indisponível</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5E6C84]">
            A autenticação foi aceite, mas o servidor não conseguiu carregar os dados comerciais. A sua conta continua ligada.
          </p>
          {workspaceError && (
            <pre className="mt-4 overflow-auto whitespace-pre-wrap rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3 text-xs text-[#344563]">{workspaceError}</pre>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
            onClick={() => void reloadData().catch(() => notify('error', 'Não foi possível actualizar os dados. Verifique a ligação e tente novamente.'))}
              className="rounded-lg bg-[#172B4D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#223D68]"
            >
              Tentar novamente
            </button>
            <button
              type="button"
              onClick={() => void exitSession()}
              className="rounded-lg border border-[#D8DEE8] px-4 py-2.5 text-sm font-semibold text-[#344563] hover:bg-[#F7F8FA]"
            >
              Terminar sessão
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (mode === 'auth_gate' || !dataset) {
    return <AuthGate />;
  }

  const effectivePerms = getEffectivePermissions(dataset.currentMember);

  return (
    <div className="flex h-dvh overflow-hidden bg-[#F7F8FA] text-[#252A34]">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenProfileModal={() => setProfileOpen(true)}
        collapsed={sidebarCollapsed}
        onCollapsedChange={setSidebarCollapsed}
      />

      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onQuickAction={(act) => {
            if (act === 'task') {
              setActiveModule('tasks');
              return;
            }
            if (act === 'contact') {
              setQuickContactFeedback(null);
              setQuickContactFeedbackError('');
            }
            setQuickAction(act);
          }}
          updateAvailable={appUpdate.updateAvailable}
          onApplyUpdate={appUpdate.applyUpdate}
        />

        <div ref={mainScrollRef} className="flex-1 overflow-y-auto">
          <main className={`w-full p-4 pb-6 sm:p-6 ${sidebarRail ? '' : 'mx-auto max-w-[1440px]'}`}>
            <ModuleRouter scrollContainerRef={mainScrollRef} />
          </main>
        </div>

        <BottomNav />
      </div>

      {/* Atalho Rápido: Contacto */}
      <Modal open={quickAction === 'contact' && quickContactFeedback === null} onClose={() => setQuickAction(null)} title="Novo Contacto Rápido">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (quickContactSavingRef.current) return;
            quickContactSavingRef.current = true;
            setQuickContactFeedbackError('');
            setQuickContactFeedback('saving');
            const { category, ...contactData } = quickContact;
            try {
              const created = await createContact({
                ...contactData,
                source: 'Cadastro Rápido',
                relationshipType: category,
              });
              if (created) {
                setQuickContact({ fullName: '', phone: '', email: '', sector: '', jobTitle: '', category: 'potencial_cliente' });
                setQuickContactFeedback('saved');
              } else {
                setQuickContactFeedback(null);
              }
            } catch (error) {
              setQuickContactFeedbackError(error instanceof Error ? error.message : 'Verifique a ligação e tente novamente.');
              setQuickContactFeedback('error');
            } finally {
              quickContactSavingRef.current = false;
            }
          }}
        >
          <div>
            <FieldLabel htmlFor="quick-category" required>Categoria do contacto</FieldLabel>
            <select
              id="quick-category"
              required
              className={inputClassName}
              value={quickContact.category}
              onChange={(e) => setQuickContact({ ...quickContact, category: e.target.value })}
            >
              {getWorkspaceRelationshipTypes(dataset?.workspace).map((rt) => (
                <option key={rt.key} value={rt.key}>{rt.label}</option>
              ))}
            </select>
            <p className="mt-1 text-[11px] leading-snug text-[#8993A4]">
              Cliente, Parceiro ou outra categoria comercial deste contacto.
            </p>
          </div>
          <div>
            <FieldLabel required>Nome completo</FieldLabel>
            <input
              required
              className={inputClassName}
              value={quickContact.fullName}
              onChange={(e) => setQuickContact({ ...quickContact, fullName: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel>Telefone</FieldLabel>
              <input
                className={inputClassName}
                value={quickContact.phone}
                onChange={(e) => setQuickContact({ ...quickContact, phone: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Email</FieldLabel>
              <input
                type="email"
                className={inputClassName}
                value={quickContact.email}
                onChange={(e) => setQuickContact({ ...quickContact, email: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Cargo</FieldLabel>
              <input
                className={inputClassName}
                value={quickContact.jobTitle}
                onChange={(e) => setQuickContact({ ...quickContact, jobTitle: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Sector</FieldLabel>
              <input
                className={inputClassName}
                value={quickContact.sector}
                onChange={(e) => setQuickContact({ ...quickContact, sector: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <GhostButton onClick={() => setQuickAction(null)}>Cancelar</GhostButton>
            <PrimaryButton type="submit">Criar Contacto</PrimaryButton>
          </div>
        </form>
      </Modal>
      <SaveFeedbackModal
        status={quickContactFeedback}
        error={quickContactFeedbackError}
        subject="contacto"
        onClose={() => {
          const completed = quickContactFeedback === 'saved';
          setQuickContactFeedback(null);
          setQuickContactFeedbackError('');
          if (completed) setQuickAction(null);
        }}
      />

      {/* Modal Perfil do Utilizador */}
      <Modal open={profileOpen} onClose={() => setProfileOpen(false)} title="Perfil & Permissões Activas">
        <div className="space-y-4">
          <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-4">
            <p className="text-sm font-bold text-[#172B4D]">{String(user?.user_metadata['full_name'] || dataset.currentMember.fullName)}</p>
            <p className="text-xs text-[#5E6C84]">{dataset.currentMember.invitedEmail}</p>
            <p className="mt-1 text-xs font-semibold text-[#F96326]">
              {ROLE_LABELS[dataset.currentMember.role]} · {dataset.workspace.name}
            </p>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold text-[#172B4D]">Permissões concedidas</p>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 max-h-52 overflow-y-auto">
              {ALL_PERMISSIONS.filter((p) => effectivePerms.has(p.key)).map((p) => (
                <div key={p.key} className="rounded border border-[#E8EBEF] px-2.5 py-1.5 text-xs text-[#252A34]">
                  {p.label}
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-end">
            <div className="flex gap-2">
              <GhostButton onClick={() => setProfileOpen(false)}>Fechar</GhostButton>
              <PrimaryButton
                onClick={() => {
                  setProfileOpen(false);
                  setActiveModule('settings');
                }}
              >
                Editar perfil
              </PrimaryButton>
            </div>
          </div>
        </div>
      </Modal>

      <UpdateNotifier
        open={appUpdate.promptOpen}
        onSnooze={appUpdate.snooze}
        onSilence={appUpdate.silence}
        onApply={appUpdate.applyUpdate}
      />

      {/* Notificações Toast */}
      {toasts.length > 0 && (
        <div aria-live="polite" className="fixed bottom-20 left-4 right-4 z-50 flex flex-col gap-2 sm:left-auto sm:max-w-sm lg:bottom-4">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-sm ${
                t.type === 'error'
                  ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                  : t.type === 'success'
                    ? 'border-[#E8EBEF] bg-[#172B4D] text-white'
                    : 'border-[#E8EBEF] bg-white text-[#172B4D]'
              }`}
            >
              <span>{t.text}</span>
              <button
                type="button"
                aria-label="Dispensar aviso"
                onClick={() => dismissToast(t.id)}
                className="opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  // Link público do primeiro saque: o parceiro não tem conta, por isso esta
  // rota fica fora do CRMProvider/AuthGate (o token na URL é a credencial).
  const publicKycMatch = window.location.pathname.match(/^\/primeiro-saque\/([^/]+)\/?$/);
  if (publicKycMatch) {
    return <PublicWithdrawalKycPage token={decodeURIComponent(publicKycMatch[1])} />;
  }
  return (
    <CRMProvider>
      <CRMShell />
    </CRMProvider>
  );
}