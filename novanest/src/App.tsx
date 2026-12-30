import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  AIRecommendation,
  CalendarEvent,
  DocumentItem,
  FinancePeriod,
  GoalItem,
  NavPage,
  TaskItem,
  WellnessMetric,
  WorkspaceState,
} from './types/novanest';
import { INITIAL_WORKSPACE_STATE } from './data/seedData';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { OverviewView } from './components/OverviewView';
import {
  AssistantView,
  CalendarView,
  DocumentsView,
  FinanceView,
  GoalsView,
  HelpView,
  PlannerView,
  SettingsView,
  TasksView,
  WellnessView,
} from './components/SecondaryViews';
import { CreateModal, DocumentPreviewModal } from './components/CreateModal';

const STORAGE_KEY = 'novanest_workspace_v1';

function loadInitialState(): WorkspaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed && parsed.profile && Array.isArray(parsed.tasks)) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return INITIAL_WORKSPACE_STATE;
}

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(loadInitialState);
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [financePeriod, setFinancePeriod] = useState<FinancePeriod>('This Month');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // ignore storage quota errors
    }
  }, [workspace]);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const openTasksCount = workspace.tasks.filter((t) => !t.completed).length;

  const handleToggleFocusStatus = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      focusBlocks: prev.focusBlocks.map((b) =>
        b.id === id
          ? { ...b, status: b.status === 'done' ? 'pending' : 'done' }
          : b
      ),
    }));
  };

  const handleAddFocusBlock = (title: string, subtitle: string, time: string, dayOffset: number) => {
    const colors = ['#766DF4', '#64A8F5', '#5CC8B0', '#F59F47'];
    setWorkspace((prev) => ({
      ...prev,
      focusBlocks: [
        ...prev.focusBlocks,
        {
          id: `fb-${Date.now()}`,
          title,
          subtitle,
          time,
          dayOffset,
          dotColor: colors[prev.focusBlocks.length % colors.length],
          status: 'pending',
          durationMinutes: 45,
        },
      ],
    }));
    notify(`Added "${title}" to your planner.`);
  };

  const handleDeleteFocusBlock = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      focusBlocks: prev.focusBlocks.filter((b) => b.id !== id),
    }));
  };

  const handleIncrementHabit = (id: string) => {
    setWorkspace((prev) => {
      const targetHabit = prev.habits.find((h) => h.id === id);
      if (targetHabit) {
        const nextVal = targetHabit.current >= targetHabit.target ? 0 : targetHabit.current + 1;
        notify(
          nextVal === targetHabit.target
            ? `${targetHabit.label} target completed (${nextVal}/${targetHabit.target})!`
            : `${targetHabit.label} updated to ${nextVal}/${targetHabit.target}.`
        );
      }
      return {
        ...prev,
        habits: prev.habits.map((h) =>
          h.id === id
            ? { ...h, current: h.current >= h.target ? 0 : h.current + 1 }
            : h
        ),
      };
    });
  };

  const handleSelectWeekDay = (day: string) => {
    setWorkspace((prev) => ({ ...prev, selectedWeekDay: day }));
  };

  const handleApplyRecommendation = (rec: AIRecommendation) => {
    setWorkspace((prev) => {
      const updatedRecs = prev.recommendations.map((r) =>
        r.id === rec.id ? { ...r, applied: true } : r
      );

      if (rec.actionType === 'focus-blocks' && !rec.applied) {
        const exists = prev.focusBlocks.some((b) => b.title === 'Morning Deep Block 2');
        const extras = exists
          ? []
          : [
              {
                id: `fb-rec-${Date.now()}`,
                time: '10:30',
                title: 'Morning Deep Block 2',
                subtitle: 'Added from AI suggestion',
                dotColor: '#766DF4',
                status: 'pending' as const,
                durationMinutes: 45,
                dayOffset: 1,
              },
            ];
        return {
          ...prev,
          recommendations: updatedRecs,
          focusBlocks: [...prev.focusBlocks, ...extras],
        };
      }

      if (rec.actionType === 'weekend-reset' && !rec.applied) {
        const newEvent: CalendarEvent = {
          id: `ev-rec-${Date.now()}`,
          title: 'Weekend Reset & Offline Walk',
          date: '2026-06-20',
          time: '10:00',
          category: 'Wellness',
        };
        return {
          ...prev,
          recommendations: updatedRecs,
          calendarEvents: [...prev.calendarEvents, newEvent],
        };
      }

      return { ...prev, recommendations: updatedRecs };
    });

    if (rec.actionType === 'subscriptions') {
      setActivePage('finance');
      notify('Opened Finance to review unused subscriptions.');
    } else if (rec.actionType === 'weekend-reset') {
      notify('Scheduled Weekend Reset on Sat, Jun 20.');
    } else {
      notify('Applied focused morning blocks to your planner.');
    }
  };

  const handleToggleTask = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
    }));
  };

  const handleAddTask = (
    title: string,
    category: TaskItem['category'],
    priority: TaskItem['priority'],
    dueDate: string
  ) => {
    setWorkspace((prev) => ({
      ...prev,
      tasks: [
        { id: `t-${Date.now()}`, title, category, priority, dueDate, completed: false },
        ...prev.tasks,
      ],
    }));
    notify(`Task "${title}" added.`);
  };

  const handleDeleteTask = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  };

  const handleAddGoal = (title: string, dueDate: string, category: GoalItem['category']) => {
    const styleByCat: Record<GoalItem['category'], { icon: GoalItem['icon']; color: string; tileBg: string; iconColor: string }> = {
      Career: { icon: 'globe', color: '#8D80EC', tileBg: '#E6F7F3', iconColor: '#4EB89F' },
      Health: { icon: 'run', color: '#BD8EF2', tileBg: '#F1ECFE', iconColor: '#9C6ADE' },
      Finance: { icon: 'coins', color: '#5CC8B0', tileBg: '#FEF1E6', iconColor: '#E89B4D' },
    };
    const style = styleByCat[category];
    setWorkspace((prev) => ({
      ...prev,
      goals: [
        ...prev.goals,
        {
          id: `g-${Date.now()}`,
          title,
          dueDate,
          category,
          progress: 10,
          ...style,
        },
      ],
    }));
    notify(`Goal "${title}" created.`);
  };

  const handleUpdateGoalProgress = (id: string, progress: number) => {
    setWorkspace((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === id ? { ...g, progress } : g)),
    }));
  };

  const handleAddTransaction = (title: string, category: string, amount: number) => {
    setWorkspace((prev) => {
      const monthData = prev.financeByPeriod['This Month'];
      return {
        ...prev,
        transactions: [
          {
            id: `tx-${Date.now()}`,
            title,
            category,
            date: 'Jun 16',
            amount,
            type: 'expense',
          },
          ...prev.transactions,
        ],
        financeByPeriod: {
          ...prev.financeByPeriod,
          'This Month': {
            ...monthData,
            categories: monthData.categories.map((c) =>
              c.label === category ? { ...c, amount: c.amount + amount } : c
            ),
          },
        },
      };
    });
    notify(`Logged $${amount} expense under ${category}.`);
  };

  const handleUpdateWellnessMetric = (id: WellnessMetric['id'], value: number) => {
    setWorkspace((prev) => ({
      ...prev,
      wellnessMetrics: prev.wellnessMetrics.map((m) => (m.id === id ? { ...m, value } : m)),
    }));
  };

  const handleAddDocument = (title: string, type: DocumentItem['type'], summary: string) => {
    setWorkspace((prev) => ({
      ...prev,
      documents: [
        {
          id: `d-${Date.now()}`,
          title,
          type,
          editedAgo: 'Edited just now',
          collaborators: ['emily'],
          summary,
          content: `${summary}\n\nStart capturing ideas, checklists, and calm next steps here.`,
        },
        ...prev.documents,
      ],
    }));
    notify(`Created "${title}".`);
  };

  const handleDuplicateDocument = (docId: string) => {
    setWorkspace((prev) => {
      const orig = prev.documents.find((d) => d.id === docId);
      if (!orig) return prev;
      return {
        ...prev,
        documents: [
          {
            ...orig,
            id: `d-${Date.now()}`,
            title: `${orig.title} (Copy)`,
            editedAgo: 'Edited just now',
          },
          ...prev.documents,
        ],
      };
    });
    notify('Document duplicated.');
  };

  const handleDeleteDocument = (docId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== docId),
    }));
    notify('Document removed.');
  };

  const handleAddEvent = (ev: Omit<CalendarEvent, 'id'>) => {
    setWorkspace((prev) => ({
      ...prev,
      calendarEvents: [...prev.calendarEvents, { ...ev, id: `ev-${Date.now()}` }],
    }));
    notify(`Scheduled "${ev.title}".`);
  };

  const handleMarkAllRead = () => {
    setWorkspace((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const handleUpdateProfile = (firstName: string, fullName: string, focusSessionMinutes: number) => {
    setWorkspace((prev) => ({
      ...prev,
      profile: { ...prev.profile, firstName, fullName, focusSessionMinutes },
    }));
    notify('Profile preferences saved.');
  };

  const handleResetWorkspace = () => {
    setWorkspace(INITIAL_WORKSPACE_STATE);
    window.localStorage.removeItem(STORAGE_KEY);
    notify('Workspace restored to default state.');
  };

  return (
    <div className="min-h-screen flex bg-[#F6F7FC] text-[#171A2B]">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        openTasksCount={openTasksCount}
        profile={workspace.profile}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          workspace={workspace}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenNewModal={() => setCreateModalOpen(true)}
          onNavigate={setActivePage}
          onMarkAllRead={handleMarkAllRead}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-7 pt-4 max-w-[1440px] w-full mx-auto">
          {activePage === 'overview' && (
            <OverviewView
              workspace={workspace}
              financePeriod={financePeriod}
              onChangeFinancePeriod={setFinancePeriod}
              onNavigate={setActivePage}
              onToggleFocusStatus={handleToggleFocusStatus}
              onIncrementHabit={handleIncrementHabit}
              onSelectWeekDay={handleSelectWeekDay}
              onApplyRecommendation={handleApplyRecommendation}
              onOpenDocument={setPreviewDoc}
              onDuplicateDocument={handleDuplicateDocument}
              onDeleteDocument={handleDeleteDocument}
              onNotify={notify}
            />
          )}
          {activePage === 'planner' && (
            <PlannerView
              workspace={workspace}
              onToggleFocusStatus={handleToggleFocusStatus}
              onAddFocusBlock={handleAddFocusBlock}
              onDeleteFocusBlock={handleDeleteFocusBlock}
            />
          )}
          {activePage === 'tasks' && (
            <TasksView
              workspace={workspace}
              searchQuery={searchQuery}
              onToggleTask={handleToggleTask}
              onAddTask={handleAddTask}
              onDeleteTask={handleDeleteTask}
            />
          )}
          {activePage === 'calendar' && (
            <CalendarView workspace={workspace} onAddEvent={handleAddEvent} />
          )}
          {activePage === 'goals' && (
            <GoalsView
              workspace={workspace}
              onUpdateGoalProgress={handleUpdateGoalProgress}
              onAddGoal={handleAddGoal}
            />
          )}
          {activePage === 'finance' && (
            <FinanceView workspace={workspace} onAddTransaction={handleAddTransaction} />
          )}
          {activePage === 'wellness' && (
            <WellnessView
              workspace={workspace}
              onIncrementHabit={handleIncrementHabit}
              onUpdateWellnessMetric={handleUpdateWellnessMetric}
            />
          )}
          {activePage === 'documents' && (
            <DocumentsView
              workspace={workspace}
              searchQuery={searchQuery}
              onOpenDocument={setPreviewDoc}
              onAddDocument={handleAddDocument}
              onDeleteDocument={handleDeleteDocument}
            />
          )}
          {activePage === 'assistant' && <AssistantView workspace={workspace} />}
          {activePage === 'settings' && (
            <SettingsView
              workspace={workspace}
              onUpdateProfile={handleUpdateProfile}
              onResetWorkspace={handleResetWorkspace}
            />
          )}
          {activePage === 'help' && <HelpView />}
        </main>
      </div>

      <CreateModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onAddTask={handleAddTask}
        onAddFocusBlock={handleAddFocusBlock}
        onAddGoal={handleAddGoal}
        onAddTransaction={handleAddTransaction}
        onAddDocument={handleAddDocument}
      />

      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 bg-[#171A2B] text-white text-[13px] font-medium px-4 py-2.5 rounded-2xl shadow-xl border border-white/10"
        >
          <CheckCircle2 className="w-4 h-4 text-[#5CC8B0] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
