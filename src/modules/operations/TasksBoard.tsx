import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Edit3,
  LayoutGrid,
  List,
  Plus,
  Sparkles,
  Table,
  UserCheck,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { formatDatePT } from '../../lib/formatters';
import type { Contact, ContactRelationship, Referral, Task, WorkspaceMember } from '../../types/crm';

type ScopeFilter = 'all' | 'mine' | 'today' | 'upcoming';
type QuickSignal = 'overdue' | 'high' | 'unassigned' | 'no_contact' | 'cancelled' | null;
type SortKey = 'due_asc' | 'priority' | 'recent';
type ViewMode = 'board' | 'list' | 'calendar' | 'table' | 'timeline' | 'swimlanes';
type BoardColumnId = 'today' | 'pending' | 'overdue' | 'in_progress' | 'done';

const TASK_TYPE_LABELS: Record<Task['taskType'], string> = {
  chamada: 'Chamada',
  reuniao: 'Reunião',
  seguimento: 'Seguimento',
  envio_proposta: 'Proposta',
  contacto: 'Contacto',
  recrutamento_parceiro: 'Recrutamento',
  acompanhamento_parceiro: 'Acomp. parceiro',
  formacao: 'Formação',
  indicacao: 'Indicação',
  outra: 'Outra',
};

const PRIORITY_LABELS: Record<Task['priority'], string> = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
  urgente: 'Urgente',
};

const PRIORITY_RANK: Record<Task['priority'], number> = {
  urgente: 0,
  alta: 1,
  media: 2,
  baixa: 3,
};

const TASK_STATUS_LABELS: Record<'pendente' | 'em_andamento' | 'concluida' | 'cancelada', string> = {
  pendente: 'Pendente',
  em_andamento: 'Em andamento',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
};

const SCOPE_OPTIONS: ReadonlyArray<{ id: ScopeFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'mine', label: 'Minhas tarefas' },
  { id: 'today', label: 'Hoje' },
  { id: 'upcoming', label: 'Próximos dias' },
];

const VIEW_OPTIONS: ReadonlyArray<{ id: ViewMode; label: string; icon: LucideIcon }> = [
  { id: 'board', label: 'Quadro', icon: LayoutGrid },
  { id: 'list', label: 'Lista', icon: List },
  { id: 'calendar', label: 'Calendário', icon: CalendarDays },
  { id: 'table', label: 'Tabela', icon: Table },
  { id: 'timeline', label: 'Timeline', icon: BarChart3 },
  { id: 'swimlanes', label: 'Responsáveis', icon: Users },
];

function taskGroupKey(t: Task): 'em_andamento' | 'pendente' | 'concluida' | 'cancelada' {
  if (t.status === 'concluida') return 'concluida';
  if (t.status === 'cancelada') return 'cancelada';
  if (t.status === 'em_andamento') return 'em_andamento';
  return 'pendente';
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isoFromDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return isoFromDate(d);
}

function daysBetweenISO(from: string, to: string): number {
  return Math.round((new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) / 86_400_000);
}

function daysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

interface TasksViewCtx {
  items: Task[];
  today: string;
  members: WorkspaceMember[];
  contactById: Map<string, Contact>;
  memberById: Map<string, WorkspaceMember>;
  relById: Map<string, ContactRelationship>;
  refById: Map<string, Referral>;
  relTypeLabels: Record<string, string>;
  isOverdue: (t: Task) => boolean;
  onEditTask: (task: Task) => void;
  onUpdateTask: (id: string, patch: Partial<Task>) => Promise<void>;
  onNewTask: (defaults?: { date?: string; status?: 'pendente' | 'em_andamento' | 'concluida' }) => void;
}

const AVATAR_PALETTES = [
  'bg-[#CCFBF1] text-[#0F766E]',
  'bg-[#DBEAFE] text-[#1D4ED8]',
  'bg-[#FCE7F3] text-[#BE185D]',
  'bg-[#EDE9FE] text-[#6D28D9]',
  'bg-[#FEF3C7] text-[#B45309]',
  'bg-[#FEE2E2] text-[#B91C1C]',
  'bg-[#DCFCE7] text-[#15803D]',
  'bg-[#FFEDD5] text-[#C2410C]',
];

function getInitials(text: string): string {
  const parts = text.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function paletteFor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}

function tomorrowISO(todayStr: string): string {
  const d = new Date(`${todayStr}T12:00:00`);
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shortDatePT(dateStr: string, todayStr: string): string {
  if (dateStr === todayStr) return 'Hoje';
  if (dateStr === tomorrowISO(todayStr)) return 'Amanhã';
  return formatDatePT(dateStr).replace(/ de \d{4}/, '');
}

function daysLate(dueDate: string, todayStr: string): number {
  const d1 = new Date(`${dueDate}T00:00:00`).getTime();
  const d2 = new Date(`${todayStr}T00:00:00`).getTime();
  if (!Number.isFinite(d1) || !Number.isFinite(d2)) return 0;
  return Math.max(0, Math.round((d2 - d1) / 86_400_000));
}

export function TasksBoard({
  tasks,
  contacts,
  relationships,
  referrals,
  members,
  currentMemberId,
  relTypeLabels,
  today,
  onNewTask,
  onEditTask,
  onUpdateTask,
}: {
  tasks: Task[];
  contacts: Contact[];
  relationships: ContactRelationship[];
  referrals: Referral[];
  members: WorkspaceMember[];
  currentMemberId: string;
  relTypeLabels: Record<string, string>;
  today: string;
  onNewTask: (defaults?: { date?: string; status?: 'pendente' | 'em_andamento' | 'concluida' }) => void;
  onEditTask: (task: Task) => void;
  onUpdateTask: (id: string, patch: Partial<Task>) => Promise<void>;
}) {

  const [scope, setScope] = useState<ScopeFilter>('all');
  const [quickSignal, setQuickSignal] = useState<QuickSignal>(null);
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('due_asc');
  const [viewMode, setViewMode] = useState<ViewMode>('board');

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<BoardColumnId | null>(null);

  const isOverdue = (t: Task) =>
    t.status !== 'concluida' && t.status !== 'cancelada' && t.dueDate < today;

  // Mapas rápidos para evitar buscas repetidas
  const contactById = useMemo(() => new Map(contacts.map((c) => [c.id, c])), [contacts]);
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const relById = useMemo(() => new Map(relationships.map((r) => [r.id, r])), [relationships]);
  const refById = useMemo(() => new Map(referrals.map((r) => [r.id, r])), [referrals]);

  // Indicadores globais para a faixa KPI superior
  const kpis = useMemo(() => {
    const open = tasks.filter((t) => t.status !== 'concluida' && t.status !== 'cancelada');
    const overdue = open.filter((t) => t.dueDate < today);
    const dueToday = open.filter((t) => t.dueDate === today);
    const doneAll = tasks.filter((t) => t.status === 'concluida');
    const doneToday = doneAll.filter((t) => {
      const doneKey = (t.completedAt || '').slice(0, 10);
      return doneKey === today || t.dueDate === today;
    });
    const highOpen = open.filter((t) => t.priority === 'alta' || t.priority === 'urgente');
    const unassigned = open.filter((t) => !t.ownerMemberId);
    const noContact = open.filter((t) => !t.contactId);
    const cancelled = tasks.filter((t) => t.status === 'cancelada');
    const totalRelevant = tasks.filter((t) => t.status !== 'cancelada').length;
    const completionPct =
      totalRelevant > 0 ? Math.round((doneAll.length / totalRelevant) * 100) : 0;

    return {
      openCount: open.length,
      overdueCount: overdue.length,
      dueTodayCount: dueToday.length,
      doneCount: doneAll.length,
      doneTodayCount: doneToday.length,
      highOpenCount: highOpen.length,
      unassignedCount: unassigned.length,
      noContactCount: noContact.length,
      cancelledCount: cancelled.length,
      completionPct,
      totalRelevant,
    };
  }, [tasks, today]);

  // Filtragem unificada
  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        if (quickSignal === 'cancelled') return t.status === 'cancelada';
        if (t.status === 'cancelada') return false;
        return true;
      })
      .filter((t) => {
        if (scope === 'mine') return t.ownerMemberId === currentMemberId;
        if (scope === 'today') return t.dueDate === today;
        if (scope === 'upcoming')
          return t.dueDate > today && t.status !== 'concluida' && t.status !== 'cancelada';
        return true;
      })
      .filter((t) => {
        if (ownerFilter === 'all') return true;
        if (ownerFilter === 'none') return !t.ownerMemberId;
        return t.ownerMemberId === ownerFilter;
      })
      .filter((t) => (typeFilter === 'all' ? true : t.taskType === typeFilter))
      .filter((t) => {
        if (!quickSignal || quickSignal === 'cancelled') return true;
        if (quickSignal === 'overdue') return isOverdue(t);
        if (quickSignal === 'high')
          return (
            t.status !== 'concluida' &&
            (t.priority === 'alta' || t.priority === 'urgente')
          );
        if (quickSignal === 'unassigned') return t.status !== 'concluida' && !t.ownerMemberId;
        if (quickSignal === 'no_contact') return t.status !== 'concluida' && !t.contactId;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'priority') {
          const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
          if (pDiff !== 0) return pDiff;
        }
        if (sortBy === 'recent') {
          return (b.createdAt || '').localeCompare(a.createdAt || '');
        }
        return `${a.dueDate} ${a.dueTime}`.localeCompare(`${b.dueDate} ${b.dueTime}`);
      });
  }, [
    tasks,
    scope,
    quickSignal,
    ownerFilter,
    typeFilter,
    sortBy,
    currentMemberId,
    today,
  ]);

  // Distribuição mutuamente exclusiva pelas 5 colunas Kanban
  const columns = useMemo<
    Array<{
      id: BoardColumnId;
      title: string;
      hint: string;
      isGreen?: boolean;
      items: Task[];
    }>
  >(() => {
    const colToday: Task[] = [];
    const colPending: Task[] = [];
    const colOverdue: Task[] = [];
    const colInProgress: Task[] = [];
    const colDone: Task[] = [];

    for (const t of filteredTasks) {
      if (t.status === 'concluida') {
        colDone.push(t);
      } else if (t.status !== 'cancelada' && t.dueDate < today) {
        colOverdue.push(t);
      } else if (t.status === 'em_andamento') {
        colInProgress.push(t);
      } else if (t.dueDate === today) {
        colToday.push(t);
      } else {
        colPending.push(t);
      }
    }

    return [
      { id: 'today', title: 'Para hoje', hint: 'prioridade', items: colToday },
      { id: 'pending', title: 'Por iniciar', hint: 'agendadas', items: colPending },
      { id: 'overdue', title: 'Atrasadas', hint: 'rever prazo', items: colOverdue },
      { id: 'in_progress', title: 'Em andamento', hint: 'em curso', items: colInProgress },
      { id: 'done', title: 'Concluídas', hint: 'finalizadas', isGreen: true, items: colDone },
    ];
  }, [filteredTasks, today]);

  const handleDropOnColumn = async (targetCol: BoardColumnId) => {
    const taskId = draggedTaskId;
    setDraggedTaskId(null);
    setDragOverCol(null);
    if (!taskId || targetCol === 'overdue') return;
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    const patch: Partial<Task> = {};
    if (targetCol === 'done') {
      if (task.status === 'concluida') return;
      patch.status = 'concluida';
    } else if (targetCol === 'in_progress') {
      patch.status = 'em_andamento';
      if (task.dueDate < today) patch.dueDate = today;
    } else if (targetCol === 'today') {
      patch.status = 'pendente';
      patch.dueDate = today;
    } else if (targetCol === 'pending') {
      patch.status = 'pendente';
      if (task.dueDate <= today) patch.dueDate = tomorrowISO(today);
    }

    await onUpdateTask(task.id, patch);
  };

  const hasActiveFilters =
    scope !== 'all' ||
    quickSignal !== null ||
    ownerFilter !== 'all' ||
    typeFilter !== 'all';

  const clearFilters = () => {
    setScope('all');
    setQuickSignal(null);
    setOwnerFilter('all');
    setTypeFilter('all');
  };

  const handleAddForColumn = (colId: BoardColumnId) => {
    if (colId === 'pending') onNewTask({ date: tomorrowISO(today), status: 'pendente' });
    else if (colId === 'in_progress') onNewTask({ date: today, status: 'em_andamento' });
    else if (colId === 'done') onNewTask({ date: today, status: 'concluida' });
    else onNewTask({ date: today, status: 'pendente' });
  };

  const viewCtx: TasksViewCtx = {
    items: filteredTasks,
    today,
    members,
    contactById,
    memberById,
    relById,
    refById,
    relTypeLabels,
    isOverdue,
    onEditTask,
    onUpdateTask,
    onNewTask,
  };
  const currentView = VIEW_OPTIONS.find((option) => option.id === viewMode) ?? VIEW_OPTIONS[0];
  const CurrentViewIcon = currentView.icon;

  return (
    <div className="space-y-4 pb-6">
      {/* Cabeçalho topo: título à esquerda, pesquisa + vista + botão escuro à direita */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-bold leading-tight tracking-tight text-[#111827] sm:text-[28px]">
            Fluxo de Tarefas
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Filtros de escopo + selects */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="group relative">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={scope !== 'all'}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#ECEEF2] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111827] shadow-[0_1px_3px_rgba(16,24,40,0.06)] transition-colors hover:border-[#D7DAE0]"
              >
                {SCOPE_OPTIONS.find((option) => option.id === scope)?.label ?? 'Todos'}
                <ChevronDown className="h-3 w-3 text-[#9CA3AF] transition-transform group-hover:rotate-180" />
              </button>
              <div
                role="listbox"
                aria-label="Filtrar tarefas por período"
                className="invisible absolute left-0 top-full z-30 mt-1 min-w-[160px] origin-top-left rounded-xl border border-[#ECEEF2] bg-white p-1 opacity-0 shadow-lg transition-all duration-100 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
              >
                {SCOPE_OPTIONS.map((option) => {
                  const active = scope === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={(event) => {
                        setScope(option.id);
                        event.currentTarget.blur();
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                        active ? 'bg-[#F3F4F6] text-[#111827]' : 'text-[#6B7280] hover:bg-[#F9FAFB] hover:text-[#111827]'
                      }`}
                    >
                      {option.label}
                      {active && <Check className="h-3.5 w-3.5 text-[#111827]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <span className="mx-1 hidden h-4 w-px bg-[#E5E7EB] sm:inline-block" aria-hidden="true" />

            <select
              aria-label="Filtrar por responsável"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="rounded-lg border border-[#ECEEF2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] focus:border-[#111827] focus:outline-none"
            >
              <option value="all">Responsável: Todos</option>
              <option value="none">Sem responsável</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por tipo de tarefa"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-lg border border-[#ECEEF2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] focus:border-[#111827] focus:outline-none"
            >
              <option value="all">Tipo: Todos</option>
              {Object.entries(TASK_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>

            <select
              aria-label="Ordenar tarefas"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="rounded-lg border border-[#ECEEF2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] focus:border-[#111827] focus:outline-none"
            >
              <option value="due_asc">Ordenar: Prazo</option>
              <option value="priority">Ordenar: Prioridade</option>
              <option value="recent">Ordenar: Mais recentes</option>
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-lg border border-[#ECEEF2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#6B7280] hover:bg-[#F9FAFB] hover:text-[#111827]"
            >
              <X className="h-3 w-3" />
              Limpar filtros
            </button>
          )}

          {/* Alternar vista (dropdown com as 6 opções) */}
          <div className="group relative">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-label={`Vista actual: ${currentView.label}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#ECEEF2] bg-white px-2.5 py-2 text-xs font-semibold text-[#111827] shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-colors hover:border-[#D7DAE0]"
            >
              <CurrentViewIcon className="h-3.5 w-3.5 text-[#6B7280]" />
              <span className="hidden sm:inline">{currentView.label}</span>
              <ChevronDown className="h-3 w-3 text-[#9CA3AF] transition-transform group-hover:rotate-180" />
            </button>
            <div
              role="listbox"
              aria-label="Modo de visualização"
              className="invisible absolute right-0 top-full z-30 mt-1 w-44 origin-top-right rounded-xl border border-[#ECEEF2] bg-white p-1 opacity-0 shadow-lg transition-all duration-100 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
            >
              {VIEW_OPTIONS.map((option) => {
                const active = viewMode === option.id;
                const OptionIcon = option.icon;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={(event) => {
                      setViewMode(option.id);
                      event.currentTarget.blur();
                    }}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                      active ? 'bg-[#F3F4F6] text-[#111827]' : 'text-[#6B7280] hover:bg-[#F9FAFB] hover:text-[#111827]'
                    }`}
                  >
                    <OptionIcon className="h-3.5 w-3.5" />
                    <span className="flex-1">{option.label}</span>
                    {active && <Check className="h-3.5 w-3.5 text-[#111827]" />}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNewTask({ date: today, status: 'pendente' })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F2937] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#111827] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Nova
          </button>
        </div>
      </div>

      {/* KPIs — mesmo padrão visual dos indicadores do Dashboard */}
      <section aria-label="Resumo operacional de tarefas">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(
            [
              {
                label: 'Em aberto agora',
                value: kpis.openCount,
                icon: <CalendarClock className="h-4 w-4" />,
                pill: `${kpis.dueTodayCount} hoje`,
                pillClass: 'bg-[#E6F7EE] text-[#0F7A43]',
                sub: 'tarefas activas',
                signal: null,
              },
              {
                label: 'Concluídas',
                value: kpis.doneCount,
                icon: <CheckCircle2 className="h-4 w-4" />,
                pill: `${kpis.completionPct}%`,
                pillClass: kpis.completionPct >= 60 ? 'bg-[#E6F7EE] text-[#0F7A43]' : 'bg-[#FEF3C7] text-[#B45309]',
                sub: `de ${kpis.totalRelevant} no total`,
                signal: null,
              },
              {
                label: 'Atrasadas',
                value: kpis.overdueCount,
                icon: <AlertCircle className="h-4 w-4" />,
                pill: kpis.overdueCount > 0 ? 'alerta' : 'em dia',
                pillClass: kpis.overdueCount > 0 ? 'bg-[#FEE2E2] text-[#DC2626]' : 'bg-[#E6F7EE] text-[#0F7A43]',
                sub: 'prazo vencido',
                signal: 'overdue' as QuickSignal,
              },
              {
                label: 'Prioridade alta',
                value: kpis.highOpenCount,
                icon: <Sparkles className="h-4 w-4" />,
                pill: `${kpis.unassignedCount} s/ resp.`,
                pillClass: 'bg-[#F3F4F6] text-[#4B5563]',
                sub: `de ${kpis.openCount} em aberto`,
                signal: 'high' as QuickSignal,
              },
            ] as const
          ).map((kpi) => (
            <div
              key={kpi.label}
              role={kpi.signal ? 'button' : undefined}
              tabIndex={kpi.signal ? 0 : undefined}
              onClick={kpi.signal ? () => setQuickSignal(quickSignal === kpi.signal ? null : kpi.signal) : undefined}
              onKeyDown={
                kpi.signal
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setQuickSignal(quickSignal === kpi.signal ? null : kpi.signal);
                      }
                    }
                  : undefined
              }
              className={`rounded-2xl border border-[#E8EBEF] bg-white p-4 transition-all ${
                kpi.signal ? 'cursor-pointer hover:-translate-y-0.5 hover:border-[#F96326]/40 hover:shadow-md' : ''
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF1E8] text-[#F96326]">{kpi.icon}</span>
                <span className="truncate text-xs font-semibold text-[#5E6C84]">{kpi.label}</span>
              </span>
              <span className="mt-2.5 flex items-end justify-between gap-2">
                <span className="min-w-0">
                  <span className="block truncate text-[22px] font-bold leading-tight tabular-nums text-[#172B4D]">
                    {kpi.value}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${kpi.pillClass}`}>
                      {kpi.pill}
                    </span>
                    <span className="text-[11px] text-[#8993A4]">{kpi.sub}</span>
                  </span>
                </span>
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Chips rápidos com contadores (estilo "Breaching target 4 | Blocked 3...") */}
      <div className="relative flex flex-wrap items-center justify-center gap-2">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {(
            [
              { id: 'overdue', label: 'Atrasadas', count: kpis.overdueCount },
              { id: 'high', label: 'Alta prioridade', count: kpis.highOpenCount },
              { id: 'unassigned', label: 'Sem responsável', count: kpis.unassignedCount },
              { id: 'no_contact', label: 'Sem contacto', count: kpis.noContactCount },
              { id: 'cancelled', label: 'Canceladas', count: kpis.cancelledCount },
            ] as const
          ).map((chip) => {
            const active = quickSignal === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setQuickSignal(active ? null : chip.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-medium transition-all whitespace-nowrap ${
                  active
                    ? 'border-[#1F2937] bg-[#1F2937] text-white'
                    : 'border-[#ECEEF2] bg-white text-[#4B5563] hover:border-[#D1D5DB] hover:text-[#111827]'
                }`}
              >
                <span>{chip.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-[#F3F4F6] text-[#6B7280]'
                  }`}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        <span className="absolute right-0 top-1/2 hidden -translate-y-1/2 text-[11.5px] text-[#9CA3AF] tabular-nums sm:block">
          A mostrar <strong className="font-semibold text-[#374151]">{filteredTasks.length}</strong> de{' '}
          {tasks.length} tarefas
        </span>
      </div>

      {/* Quadro Kanban 5 colunas (ou vista lista opcional) */}
      {viewMode === 'board' ? (
        <div className="overflow-x-auto pb-2">
          <div className="grid min-w-[1060px] grid-cols-5 items-start gap-3">
            {columns.map((col) => {
              const isDropTarget = dragOverCol === col.id && col.id !== 'overdue';
              return (
                <section
                  key={col.id}
                  aria-label={`${col.title} (${col.items.length})`}
                  onDragOver={(e) => {
                    if (col.id === 'overdue' || !draggedTaskId) return;
                    e.preventDefault();
                    if (dragOverCol !== col.id) setDragOverCol(col.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverCol === col.id) setDragOverCol(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleDropOnColumn(col.id);
                  }}
                  className={`flex flex-col gap-2.5 rounded-2xl p-2.5 transition-colors ${
                    col.isGreen
                      ? isDropTarget
                        ? 'bg-[#D6ECDC] ring-2 ring-[#22C55E]/40'
                        : 'bg-[#E9F3EC]'
                      : isDropTarget
                        ? 'bg-[#EAECEF] ring-2 ring-[#1F2937]/20'
                        : 'bg-[#F1F2F4]/85'
                  }`}
                >
                  {/* Cabeçalho da coluna */}
                  <div className="flex items-center justify-between gap-2 px-1 pt-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h2 className="truncate text-[12.5px] font-bold text-[#111827]">
                        {col.title}
                      </h2>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                          col.isGreen
                            ? 'bg-[#D1FAE5] text-[#065F46]'
                            : 'bg-white/90 text-[#6B7280]'
                        }`}
                      >
                        {col.items.length}
                      </span>
                    </div>
                    <span
                      className={`shrink-0 text-[10.5px] font-medium ${
                        col.id === 'overdue' && col.items.length > 0
                          ? 'text-[#DC2626]'
                          : col.isGreen
                            ? 'text-[#15803D]'
                            : 'text-[#9CA3AF]'
                      }`}
                    >
                      {col.hint}
                    </span>
                  </div>

                  {/* Card de resumo verde no topo da coluna Concluídas (espelha "Today so far") */}
                  {col.isGreen && (
                    <div className="rounded-xl border border-[#D4E7DA] bg-white p-3.5 shadow-[0_1px_3px_rgba(16,24,40,0.04)]">
                      <p className="text-[12px] font-bold text-[#111827]">Progresso actual</p>
                      <div className="mt-2.5 space-y-1.5 text-[11.5px]">
                        <div className="flex items-center justify-between">
                          <span className="text-[#6B7280]">Concluídas</span>
                          <span className="font-bold text-[#111827] tabular-nums">{kpis.doneCount}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#6B7280]">Em aberto</span>
                          <span className="font-bold text-[#111827] tabular-nums">{kpis.openCount}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#6B7280]">Atrasadas</span>
                          <span className="font-bold text-[#111827] tabular-nums">{kpis.overdueCount}</span>
                        </div>
                      </div>
                      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                        <div
                          className="h-full rounded-full bg-[#15803D] transition-all duration-300"
                          style={{ width: `${Math.max(0, Math.min(100, kpis.completionPct))}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-[10.5px] text-[#6B7280] tabular-nums">
                        {kpis.completionPct}% das tarefas finalizadas
                      </p>
                    </div>
                  )}

                  {/* Cartões da coluna */}
                  <div className="flex flex-col gap-2.5">
                    {col.items.map((t) => {
                      const contact = t.contactId ? contactById.get(t.contactId) : undefined;
                      const owner = t.ownerMemberId ? memberById.get(t.ownerMemberId) : undefined;
                      const overdue = isOverdue(t);
                      const lateCount = overdue ? daysLate(t.dueDate, today) : 0;
                      const isHigh = t.priority === 'alta' || t.priority === 'urgente';
                      const avatarSeed = contact?.fullName || t.title;
                      const avatarLabel = getInitials(avatarSeed);
                      const showNoteBox =
                        col.id !== 'done' &&
                        (overdue || (isHigh && t.description) || Boolean(t.description));

                      return (
                        <article
                          key={t.id}
                          draggable
                          onDragStart={() => setDraggedTaskId(t.id)}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setDragOverCol(null);
                          }}
                          onClick={() => onEditTask(t)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onEditTask(t);
                            }
                          }}
                          className={`group cursor-pointer rounded-xl border bg-white p-3.5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] transition-all hover:border-[#D1D5DB] hover:shadow-[0_4px_12px_rgba(16,24,40,0.07)] ${
                            draggedTaskId === t.id ? 'opacity-50' : ''
                          } ${
                            col.isGreen
                              ? 'border-[#DDEADF]'
                              : overdue
                                ? 'border-[#FECACA]'
                                : 'border-[#ECEEF2]'
                          }`}
                        >
                          {/* Cabeçalho: avatar(es) + título + subtítulo */}
                          <div className="flex items-start gap-2.5">
                            <div className="flex shrink-0 items-center -space-x-1.5 pt-0.5">
                              <span
                                className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold ring-2 ring-white ${paletteFor(avatarSeed)}`}
                              >
                                {avatarLabel}
                              </span>
                              {owner && (
                                <span
                                  title={`Responsável: ${owner.fullName}`}
                                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[8.5px] font-bold ring-2 ring-white ${paletteFor(owner.id)}`}
                                >
                                  {getInitials(owner.fullName)}
                                </span>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p
                                className={`truncate text-[12.5px] font-bold leading-snug ${
                                  t.status === 'concluida'
                                    ? 'text-[#374151] line-through decoration-[#9CA3AF]'
                                    : 'text-[#111827]'
                                }`}
                              >
                                {t.title}
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-[#6B7280]">
                                {contact ? contact.fullName : TASK_TYPE_LABELS[t.taskType]}
                              </p>
                            </div>
                          </div>

                          {/* Linha de prazo / pill de estado */}
                          <div className="mt-2.5 flex items-center justify-between gap-2 text-[10.5px]">
                            <span className="truncate text-[#9CA3AF]">
                              {TASK_TYPE_LABELS[t.taskType]}
                              {contact ? ` · ${shortDatePT(t.dueDate, today)}` : ''}
                            </span>

                            <span
                              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-semibold tabular-nums ${
                                col.isGreen
                                  ? 'bg-[#E6F7EE] text-[#0F7A43]'
                                  : overdue
                                    ? 'bg-[#FEE2E2] text-[#DC2626]'
                                    : isHigh
                                      ? 'bg-[#FEF3C7] text-[#B45309]'
                                      : 'bg-[#F3F4F6] text-[#6B7280]'
                              }`}
                            >
                              <Clock className="h-2.5 w-2.5" />
                              {overdue
                                ? `${lateCount}d atraso`
                                : t.dueTime || shortDatePT(t.dueDate, today)}
                            </span>
                          </div>

                          {/* Caixa de alerta / nota suave (espelha as notas creme da referência) */}
                          {showNoteBox && (
                            <div
                              className={`mt-2.5 flex items-start gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] leading-snug ${
                                overdue
                                  ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#78350F]'
                                  : 'border-[#F3E8D0] bg-[#FEFCF5] text-[#6B5B3E]'
                              }`}
                            >
                              <AlertCircle className="mt-0.5 h-3 w-3 shrink-0 text-[#D97706]" />
                              <p className="line-clamp-2">
                                {overdue
                                  ? t.description || `Prazo vencido em ${formatDatePT(t.dueDate)}.`
                                  : t.description}
                              </p>
                            </div>
                          )}

                          {/* Botões de acção contextual (como "Invoice $42" / "Follow up with lab") */}
                          {col.id === 'in_progress' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void onUpdateTask(t.id, { status: 'concluida' });
                              }}
                              className="mt-3 w-full rounded-full bg-[#77D96D] px-3 py-1.5 text-[11.5px] font-semibold text-[#0F3D15] transition-colors hover:bg-[#64CC59]"
                            >
                              Concluir tarefa
                            </button>
                          )}

                          {col.id === 'today' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void onUpdateTask(t.id, { status: 'em_andamento' });
                              }}
                              className="mt-3 w-full rounded-full border border-[#D1D5DB] bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#111827] transition-colors hover:bg-[#F9FAFB]"
                            >
                              Iniciar agora
                            </button>
                          )}

                          {col.id === 'overdue' && (
                            <div className="mt-3 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void onUpdateTask(t.id, { dueDate: today, status: 'pendente' });
                                }}
                                className="flex-1 rounded-full border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#111827] transition-colors hover:bg-[#F9FAFB]"
                              >
                                Mover p/ hoje
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void onUpdateTask(t.id, { status: 'concluida' });
                                }}
                                aria-label={`Concluir ${t.title}`}
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E6F7EE] text-[#0F7A43] transition-colors hover:bg-[#CCF0DC]"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}

                          {col.isGreen && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void onUpdateTask(t.id, { status: 'pendente' });
                              }}
                              className="mt-2.5 flex w-full items-center justify-center gap-1 rounded-full border border-[#D4E7DA] bg-[#F5FBF6] px-3 py-1 text-[11px] font-medium text-[#15803D] transition-colors hover:bg-[#E6F5EA]"
                            >
                              <UserCheck className="h-3 w-3" />
                              Reabrir
                            </button>
                          )}
                        </article>
                      );
                    })}

                    {col.items.length === 0 && (
                      <div className="rounded-xl border border-dashed border-[#D1D5DB]/80 bg-white/40 px-3 py-5 text-center text-[11px] text-[#9CA3AF]">
                        Sem tarefas nesta etapa
                      </div>
                    )}
                  </div>

                  {/* Rodapé da coluna: "+ Nova tarefa" */}
                  {col.id !== 'overdue' && (
                    <button
                      type="button"
                      onClick={() => handleAddForColumn(col.id)}
                      className={`mt-0.5 flex w-full items-center justify-center gap-1 rounded-xl py-2 text-[11.5px] font-medium transition-colors ${
                        col.isGreen
                          ? 'text-[#15803D]/80 hover:bg-white/60 hover:text-[#15803D]'
                          : 'text-[#6B7280] hover:bg-white/75 hover:text-[#111827]'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Adicionar tarefa
                    </button>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      ) : viewMode === 'list' ? (
        /* Vista em lista */
        <div className="overflow-hidden rounded-2xl border border-[#ECEEF2] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.04)]">
          {filteredTasks.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-[#6B7280]">
              Nenhuma tarefa encontrada para os filtros actuais.
            </div>
          ) : (
            <div className="divide-y divide-[#F1F3F6]">
              {filteredTasks.map((t) => {
                const contact = t.contactId ? contactById.get(t.contactId) : undefined;
                const rel = t.relationshipId ? relById.get(t.relationshipId) : undefined;
                const ref = t.referralId ? refById.get(t.referralId) : undefined;
                const refClient = ref ? contactById.get(ref.clientContactId) : undefined;
                const overdue = isOverdue(t);

                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[#F9FAFB]"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateTask(t.id, {
                            status: t.status === 'concluida' ? 'pendente' : 'concluida',
                          })
                        }
                        aria-label={
                          t.status === 'concluida' ? `Reabrir ${t.title}` : `Concluir ${t.title}`
                        }
                        className="mt-0.5 shrink-0 text-[#6B7280] hover:text-[#15803D]"
                      >
                        {t.status === 'concluida' ? (
                          <CheckCircle2 className="h-5 w-5 text-[#15803D]" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold ${
                            t.status === 'concluida'
                              ? 'text-[#6B7280] line-through'
                              : 'text-[#111827]'
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#6B7280]">
                          {TASK_TYPE_LABELS[t.taskType]} · Prioridade {PRIORITY_LABELS[t.priority]}
                          {contact ? ` · ${contact.fullName}` : ''}
                          {rel
                            ? ` · Rel: ${relTypeLabels[rel.relationshipType] ?? rel.relationshipType}`
                            : ''}
                          {ref ? ` · Indicação: ${refClient?.fullName ?? ref.id}` : ''}
                        </p>
                        {t.description && (
                          <p className="mt-1 text-xs text-[#9CA3AF]">{t.description}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3 text-right">
                      <div>
                        <div
                          className={`flex items-center justify-end gap-1 text-xs font-semibold tabular-nums ${
                            overdue ? 'text-[#DC2626]' : 'text-[#111827]'
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {formatDatePT(t.dueDate)} · {t.dueTime}
                        </div>
                        <div className="text-[11px] text-[#6B7280]">
                          {overdue
                            ? 'Atrasada'
                            : TASK_STATUS_LABELS[
                                t.status === 'atrasada' ? 'pendente' : t.status
                              ]}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Editar tarefa ${t.title}`}
                        onClick={() => onEditTask(t)}
                        className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : viewMode === 'calendar' ? (
        <TasksCalendar ctx={viewCtx} />
      ) : viewMode === 'table' ? (
        <TasksProgressTable ctx={viewCtx} />
      ) : viewMode === 'timeline' ? (
        <TasksTimeline ctx={viewCtx} />
      ) : (
        <TasksSwimlanes ctx={viewCtx} />
      )}
    </div>
  );
}

const PRIORITY_CHIP: Record<Task['priority'], string> = {
  baixa: 'bg-[#F3F4F6] text-[#6B7280]',
  media: 'bg-[#E0F2FE] text-[#0369A1]',
  alta: 'bg-[#FEF3C7] text-[#B45309]',
  urgente: 'bg-[#FEE2E2] text-[#DC2626]',
};

const GROUP_LABELS: Record<string, string> = {
  em_andamento: 'Em andamento',
  pendente: 'Por iniciar',
  concluida: 'Concluídas',
  cancelada: 'Canceladas',
};

const WEEKDAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function EmptyTasksView() {
  return (
    <div className="rounded-2xl border border-[#ECEEF2] bg-white px-6 py-12 text-center text-sm text-[#6B7280] shadow-[0_1px_3px_rgba(16,24,40,0.04)]">
      Nenhuma tarefa encontrada para os filtros actuais.
    </div>
  );
}

function TaskCheckbox({ task, onUpdateTask }: { task: Task; onUpdateTask: TasksViewCtx['onUpdateTask'] }) {
  const done = task.status === 'concluida';
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void onUpdateTask(task.id, { status: done ? 'pendente' : 'concluida' });
      }}
      aria-label={done ? `Reabrir ${task.title}` : `Concluir ${task.title}`}
      className="shrink-0 text-[#6B7280] hover:text-[#15803D]"
    >
      {done ? <CheckCircle2 className="h-5 w-5 text-[#15803D]" /> : <Circle className="h-5 w-5" />}
    </button>
  );
}

function TasksProgressTable({ ctx }: { ctx: TasksViewCtx }) {
  const groups = useMemo(() => {
    const defs = ['em_andamento', 'pendente', 'concluida', 'cancelada'];
    return defs
      .map((id) => ({ id, items: ctx.items.filter((t) => taskGroupKey(t) === id) }))
      .filter((g) => g.items.length > 0);
  }, [ctx.items]);

  const totals = useMemo(() => {
    const relevant = ctx.items.filter((t) => t.status !== 'cancelada');
    const done = relevant.filter((t) => t.status === 'concluida').length;
    return { done, total: relevant.length, pct: relevant.length ? Math.round((done / relevant.length) * 100) : 0 };
  }, [ctx.items]);

  if (ctx.items.length === 0) return <EmptyTasksView />;

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-[#ECEEF2] bg-white px-5 py-4 shadow-[0_1px_3px_rgba(16,24,40,0.04)]">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#374151]">Progresso geral</span>
          <span className="tabular-nums text-[#6B7280]">{totals.done} de {totals.total} concluídas · {totals.pct}%</span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
          <div className="h-full rounded-full bg-[#15803D] transition-all duration-300" style={{ width: `${totals.pct}%` }} />
        </div>
      </div>

      {groups.map((group) => {
        const doneInGroup = group.items.filter((t) => t.status === 'concluida').length;
        const groupPct = group.items.length ? Math.round((doneInGroup / group.items.length) * 100) : 0;
        return (
          <section key={group.id} className="overflow-hidden rounded-2xl border border-[#ECEEF2] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.04)]">
            <header className="flex items-center gap-3 border-b border-[#F1F3F6] bg-[#F9FAFB] px-4 py-2.5">
              <h3 className="text-xs font-bold text-[#111827]">{GROUP_LABELS[group.id]}</h3>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold tabular-nums text-[#6B7280] ring-1 ring-[#ECEEF2]">
                {group.items.length}
              </span>
              {group.id !== 'concluida' && group.id !== 'cancelada' && (
                <div className="ml-auto flex items-center gap-2">
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#E5E7EB]">
                    <div className="h-full rounded-full bg-[#15803D]" style={{ width: `${groupPct}%` }} />
                  </div>
                  <span className="text-[10px] tabular-nums text-[#9CA3AF]">{groupPct}%</span>
                </div>
              )}
            </header>
            <div className="divide-y divide-[#F1F3F6]">
              {group.items.map((t) => {
                const contact = t.contactId ? ctx.contactById.get(t.contactId) : undefined;
                const owner = t.ownerMemberId ? ctx.memberById.get(t.ownerMemberId) : undefined;
                const overdue = ctx.isOverdue(t);
                const done = t.status === 'concluida';
                return (
                  <div
                    key={t.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => ctx.onEditTask(t)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        ctx.onEditTask(t);
                      }
                    }}
                    className="flex cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[#F9FAFB]"
                  >
                    <TaskCheckbox task={t} onUpdateTask={ctx.onUpdateTask} />
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-[13px] font-semibold ${done ? 'text-[#6B7280] line-through' : 'text-[#111827]'}`}>
                        {t.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[#6B7280]">
                        {TASK_TYPE_LABELS[t.taskType]}
                        {contact ? ` · ${contact.fullName}` : ''}
                        {owner ? ` · ${owner.fullName}` : ''}
                      </p>
                    </div>
                    <span className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline ${PRIORITY_CHIP[t.priority]}`}>
                      {PRIORITY_LABELS[t.priority]}
                    </span>
                    <span className={`w-20 shrink-0 text-right text-[11px] font-medium tabular-nums ${overdue ? 'text-[#DC2626]' : 'text-[#6B7280]'}`}>
                      {overdue ? `${daysLate(t.dueDate, ctx.today)}d atraso` : shortDatePT(t.dueDate, ctx.today)}
                    </span>
                    <button
                      type="button"
                      aria-label={`Editar tarefa ${t.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        ctx.onEditTask(t);
                      }}
                      className="shrink-0 rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function calendarChipClass(t: Task, overdue: boolean): string {
  if (t.status === 'concluida') return 'bg-[#DCFCE7] text-[#15803D]';
  if (t.status === 'cancelada') return 'bg-[#F3F4F6] text-[#9CA3AF] line-through';
  if (overdue) return 'bg-[#FEE2E2] text-[#DC2626]';
  if (t.status === 'em_andamento') return 'bg-[#DBEAFE] text-[#1D4ED8]';
  return 'bg-[#F1F5F9] text-[#334155]';
}

function TasksCalendar({ ctx }: { ctx: TasksViewCtx }) {
  const [month, setMonth] = useState(() => ctx.today.slice(0, 7));

  const byDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of ctx.items) {
      if (!t.dueDate) continue;
      const arr = map.get(t.dueDate) ?? [];
      arr.push(t);
      map.set(t.dueDate, arr);
    }
    return map;
  }, [ctx.items]);

  const cells = useMemo(() => {
    const offset = (new Date(`${month}-01T12:00:00`).getDay() + 6) % 7;
    const total = daysInMonth(month);
    const list: Array<{ iso: string; day: number; outside: boolean }> = [];
    for (let i = 0; i < offset; i += 1) list.push({ iso: '', day: 0, outside: true });
    for (let d = 1; d <= total; d += 1) list.push({ iso: `${month}-${pad2(d)}`, day: d, outside: false });
    while (list.length % 7 !== 0) list.push({ iso: '', day: 0, outside: true });
    return list;
  }, [month]);

  const monthLabel = new Date(`${month}-15T12:00:00`)
    .toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' })
    .replace(/^./, (c) => c.toUpperCase());

  return (
    <div className="overflow-hidden rounded-2xl border border-[#ECEEF2] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.04)]">
      <div className="flex items-center justify-between border-b border-[#F1F3F6] px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMonth((m) => shiftMonth(m, -1))}
            aria-label="Mês anterior"
            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
            aria-label="Mês seguinte"
            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <h3 className="ml-1 text-sm font-bold capitalize text-[#111827]">{monthLabel}</h3>
        </div>
        <button
          type="button"
          onClick={() => setMonth(ctx.today.slice(0, 7))}
          className="rounded-lg border border-[#ECEEF2] px-2.5 py-1 text-[11px] font-semibold text-[#6B7280] hover:bg-[#F9FAFB] hover:text-[#111827]"
        >
          Hoje
        </button>
      </div>

      <div className="grid grid-cols-7 border-b border-[#F1F3F6] bg-[#F9FAFB]">
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className="px-2 py-1.5 text-center text-[10px] font-bold uppercase tracking-wide text-[#9CA3AF]">
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((cell, index) => {
          if (cell.outside) {
            return <div key={`blank-${index}`} className="min-h-[88px] border-b border-r border-[#F1F3F6] bg-[#FAFAFB]" />;
          }
          const dayTasks = byDay.get(cell.iso) ?? [];
          const isToday = cell.iso === ctx.today;
          return (
            <div key={cell.iso} className="group/cell relative min-h-[88px] border-b border-r border-[#F1F3F6] p-1.5">
              <div className="flex items-center justify-between">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums ${
                    isToday ? 'bg-[#F96326] text-white' : 'text-[#6B7280]'
                  }`}
                >
                  {cell.day}
                </span>
                <button
                  type="button"
                  aria-label={`Nova tarefa em ${formatDatePT(cell.iso)}`}
                  onClick={() => ctx.onNewTask({ date: cell.iso, status: 'pendente' })}
                  className="rounded p-0.5 text-[#9CA3AF] opacity-0 transition-opacity hover:bg-[#F3F4F6] hover:text-[#111827] group-hover/cell:opacity-100"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
              <div className="mt-1 space-y-1">
                {dayTasks.slice(0, 3).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    title={`${t.title} · ${TASK_TYPE_LABELS[t.taskType]}`}
                    onClick={() => ctx.onEditTask(t)}
                    className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium ${calendarChipClass(t, ctx.isOverdue(t))}`}
                  >
                    {t.dueTime ? `${t.dueTime} ` : ''}{t.title}
                  </button>
                ))}
                {dayTasks.length > 3 && (
                  <span className="block px-1.5 text-[10px] font-semibold text-[#9CA3AF]">+{dayTasks.length - 3} mais</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function timelineBarClass(t: Task, overdue: boolean): string {
  if (t.status === 'concluida') return 'bg-[#15803D]';
  if (t.status === 'cancelada') return 'bg-[#9CA3AF]';
  if (overdue) return 'bg-[#DC2626]';
  if (t.status === 'em_andamento') return 'bg-[#315AA6]';
  return 'bg-[#F96326]';
}

function TasksTimeline({ ctx }: { ctx: TasksViewCtx }) {
  const range = useMemo(() => {
    let min = ctx.today;
    let max = ctx.today;
    for (const t of ctx.items) {
      const startCandidate = (t.createdAt || '').slice(0, 10) || t.dueDate;
      if (startCandidate && startCandidate < min) min = startCandidate;
      if (t.dueDate > max) max = t.dueDate;
    }
    return { start: addDaysISO(min, -3), end: addDaysISO(max, 3) };
  }, [ctx.items, ctx.today]);

  const totalDays = Math.max(1, daysBetweenISO(range.start, range.end) + 1);
  const todayOffset = daysBetweenISO(range.start, ctx.today);
  const sorted = useMemo(() => [...ctx.items].sort((a, b) => a.dueDate.localeCompare(b.dueDate)), [ctx.items]);

  if (ctx.items.length === 0) return <EmptyTasksView />;

  return (
    <div className="overflow-hidden rounded-2xl border border-[#ECEEF2] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.04)]">
      <div className="flex items-center gap-3 border-b border-[#F1F3F6] bg-[#F9FAFB] px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wide text-[#9CA3AF]">
        <span className="w-44 shrink-0">Tarefa</span>
        <span className="flex-1">
          {formatDatePT(range.start)} — {formatDatePT(range.end)}
        </span>
        <span className="w-28 shrink-0 text-right">Prazo</span>
      </div>
      <div className="divide-y divide-[#F1F3F6]">
        {sorted.map((t) => {
          const overdue = ctx.isOverdue(t);
          const createdDay = (t.createdAt || '').slice(0, 10) || t.dueDate;
          const barStart = createdDay <= t.dueDate ? createdDay : t.dueDate;
          const left = Math.max(0, Math.min(100, (daysBetweenISO(range.start, barStart) / totalDays) * 100));
          const width = Math.max(1.5, Math.min(100 - left, (Math.max(1, daysBetweenISO(barStart, t.dueDate) + 1) / totalDays) * 100));
          const owner = t.ownerMemberId ? ctx.memberById.get(t.ownerMemberId) : undefined;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => ctx.onEditTask(t)}
              title={`${t.title} · ${TASK_TYPE_LABELS[t.taskType]}${owner ? ` · ${owner.fullName}` : ''}`}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#F9FAFB]"
            >
              <span className={`w-44 shrink-0 truncate text-xs font-medium ${t.status === 'concluida' ? 'text-[#6B7280] line-through' : 'text-[#111827]'}`}>
                {t.title}
              </span>
              <span className="relative h-6 flex-1 rounded-md bg-[#F3F4F6]">
                <span
                  className={`absolute top-1/2 h-2 -translate-y-1/2 rounded-full ${timelineBarClass(t, overdue)}`}
                  style={{ left: `${left}%`, width: `${width}%` }}
                />
                {todayOffset >= 0 && todayOffset <= totalDays && (
                  <span
                    className="absolute top-0 h-full w-px bg-[#DC2626]/60"
                    style={{ left: `${(todayOffset / totalDays) * 100}%` }}
                  />
                )}
              </span>
              <span className={`w-28 shrink-0 text-right text-[11px] font-medium tabular-nums ${overdue ? 'text-[#DC2626]' : 'text-[#6B7280]'}`}>
                {shortDatePT(t.dueDate, ctx.today)}
                {overdue ? ` · ${daysLate(t.dueDate, ctx.today)}d` : ''}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TasksSwimlanes({ ctx }: { ctx: TasksViewCtx }) {
  const lanes = useMemo(() => {
    const result: Array<{ member: WorkspaceMember | null; items: Task[] }> = ctx.members.map((member) => ({
      member,
      items: ctx.items.filter((t) => t.ownerMemberId === member.id),
    }));
    const known = new Set(ctx.members.map((m) => m.id));
    const unassigned = ctx.items.filter((t) => !t.ownerMemberId || !known.has(t.ownerMemberId));
    if (unassigned.length > 0) result.push({ member: null, items: unassigned });
    return result.filter((lane) => lane.items.length > 0);
  }, [ctx.items, ctx.members]);

  if (ctx.items.length === 0) return <EmptyTasksView />;

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {lanes.map((lane) => {
        const seed = lane.member?.id ?? 'unassigned';
        const name = lane.member?.fullName ?? 'Sem responsável';
        const doneCount = lane.items.filter((t) => t.status === 'concluida').length;
        return (
          <section key={seed} className="w-72 shrink-0 rounded-2xl border border-[#ECEEF2] bg-[#F9FAFB]">
            <header className="flex items-center gap-2.5 border-b border-[#ECEEF2] px-3.5 py-3">
              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold ${paletteFor(seed)}`}>
                {getInitials(name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[#111827]">{name}</p>
                <p className="text-[10px] text-[#9CA3AF] tabular-nums">{doneCount}/{lane.items.length} concluídas</p>
              </div>
            </header>
            <div className="flex max-h-[560px] flex-col gap-2 overflow-y-auto p-3">
              {lane.items.map((t) => {
                const contact = t.contactId ? ctx.contactById.get(t.contactId) : undefined;
                const overdue = ctx.isOverdue(t);
                const done = t.status === 'concluida';
                return (
                  <article
                    key={t.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => ctx.onEditTask(t)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        ctx.onEditTask(t);
                      }
                    }}
                    className={`cursor-pointer rounded-xl border bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:border-[#D1D5DB] ${
                      overdue ? 'border-[#FECACA]' : 'border-[#ECEEF2]'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <TaskCheckbox task={t} onUpdateTask={ctx.onUpdateTask} />
                      <div className="min-w-0 flex-1">
                        <p className={`text-[12.5px] font-semibold leading-snug ${done ? 'text-[#6B7280] line-through' : 'text-[#111827]'}`}>
                          {t.title}
                        </p>
                        <p className="mt-1 text-[10.5px] text-[#9CA3AF]">
                          {TASK_TYPE_LABELS[t.taskType]}
                          {contact ? ` · ${contact.fullName}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[10.5px]">
                      <span className={`rounded-full px-1.5 py-0.5 font-semibold ${PRIORITY_CHIP[t.priority]}`}>
                        {PRIORITY_LABELS[t.priority]}
                      </span>
                      <span className={`font-medium tabular-nums ${overdue ? 'text-[#DC2626]' : 'text-[#6B7280]'}`}>
                        {overdue ? `${daysLate(t.dueDate, ctx.today)}d atraso` : shortDatePT(t.dueDate, ctx.today)}
                      </span>
                    </div>
                  </article>
                );
              })}
              {lane.items.length === 0 && (
                <p className="px-2 py-4 text-center text-[11px] text-[#9CA3AF]">Sem tarefas</p>
              )}
            </div>
          </section>
        );
      })}
      {lanes.length === 0 && <EmptyTasksView />}
    </div>
  );
}
