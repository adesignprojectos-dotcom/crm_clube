import React, { useMemo, useState } from 'react';
import {
  Check,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Globe,
  Coins,
  Dumbbell,
  BookOpen,
  Droplet,
  Moon,
  Send,
  Sparkles,
  RotateCcw,
  ChevronDown,
} from 'lucide-react';
import {
  CalendarEvent,
  DocumentItem,
  GoalItem,
  TaskItem,
  WellnessMetric,
  WorkspaceState,
} from '../types/novanest';
import { FileTypeIcon, PersonAvatar, RunningShoeIcon } from './Icons';
import { formatMinutes } from '../data/seedData';

/* -------------------- PLANNER VIEW -------------------- */
export function PlannerView({
  workspace,
  onToggleFocusStatus,
  onAddFocusBlock,
  onDeleteFocusBlock,
}: {
  workspace: WorkspaceState;
  onToggleFocusStatus: (id: string) => void;
  onAddFocusBlock: (title: string, subtitle: string, time: string, dayOffset: number) => void;
  onDeleteFocusBlock: (id: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [time, setTime] = useState('16:00');
  const [dayOffset, setDayOffset] = useState(0);

  const days = [
    { offset: -1, label: 'Sun, Jun 15' },
    { offset: 0, label: 'Mon, Jun 16' },
    { offset: 1, label: 'Tue, Jun 17' },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddFocusBlock(title.trim(), subtitle.trim() || 'Focused session', time, dayOffset);
    setTitle('');
    setSubtitle('');
  };

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#171A2B]">Daily Planner</h1>
        <p className="text-[14px] text-[#6E7387] mt-1">Organize your calm, intentional time blocks across the week.</p>
      </div>

      <form onSubmit={handleSubmit} className="nova-card p-5 grid grid-cols-1 md:grid-cols-[1.4fr_1.2fr_120px_140px_auto] gap-3 items-end">
        <div>
          <label className="block text-[12px] font-medium text-[#5E6379] mb-1">Block Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Design Sprint"
            className="w-full h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#5250E4]/30 focus:bg-white"
          />
        </div>
        <div>
          <label className="block text-[12px] font-medium text-[#5E6379] mb-1">Context</label>
          <input
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Landing page polish"
            className="w-full h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#5250E4]/30 focus:bg-white"
          />
        </div>
        <div>
          <label className="block text-[12px] font-medium text-[#5E6379] mb-1">Time</label>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="w-full h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#5250E4]/30 focus:bg-white"
          />
        </div>
        <div>
          <label className="block text-[12px] font-medium text-[#5E6379] mb-1">Day</label>
          <select
            value={dayOffset}
            onChange={(e) => setDayOffset(Number(e.target.value))}
            className="w-full h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#5250E4]/30 focus:bg-white"
          >
            {days.map((d) => (
              <option key={d.offset} value={d.offset}>{d.label}</option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="h-10 px-4 rounded-xl bg-[#5250E4] hover:bg-[#4442CC] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add Block
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {days.map((day) => {
          const blocks = workspace.focusBlocks
            .filter((b) => b.dayOffset === day.offset)
            .sort((a, b) => a.time.localeCompare(b.time));
          return (
            <div key={day.offset} className="nova-card p-5 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-[#F0F1F7]">
                <h2 className="text-[15.5px] font-bold text-[#171A2B]">{day.label}</h2>
                <span className="text-[12px] font-medium text-[#7D8298] tabular-nums">{blocks.length} blocks</span>
              </div>
              {blocks.length === 0 ? (
                <p className="text-[13px] text-[#8A8FA4] py-8 text-center">Open schedule — enjoy the breathing room.</p>
              ) : (
                blocks.map((block) => (
                  <div
                    key={block.id}
                    className="flex items-center gap-3 p-3 rounded-xl bg-[#F8F9FD] hover:bg-[#F1F2FC] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleFocusStatus(block.id)}
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 cursor-pointer border ${
                        block.status === 'done'
                          ? 'bg-[#5CC8B0] border-[#5CC8B0] text-white'
                          : 'border-[#C9CEE0] bg-white hover:border-[#5250E4]'
                      }`}
                      aria-label={`Toggle ${block.title}`}
                    >
                      {block.status === 'done' && <Check className="w-3 h-3 stroke-[3]" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] font-semibold text-[#5250E4] tabular-nums">{block.time}</span>
                        <span
                          className={`text-[13.5px] font-semibold truncate ${
                            block.status === 'done' ? 'line-through text-[#8E93A8]' : 'text-[#171A2B]'
                          }`}
                        >
                          {block.title}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#7A7F95] truncate">{block.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteFocusBlock(block.id)}
                      aria-label={`Remove ${block.title}`}
                      className="p-1.5 rounded-lg text-[#959AB0] hover:text-[#D14338] hover:bg-white cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------- TASKS VIEW -------------------- */
export function TasksView({
  workspace,
  searchQuery,
  onToggleTask,
  onAddTask,
  onDeleteTask,
}: {
  workspace: WorkspaceState;
  searchQuery: string;
  onToggleTask: (id: string) => void;
  onAddTask: (title: string, category: TaskItem['category'], priority: TaskItem['priority'], dueDate: string) => void;
  onDeleteTask: (id: string) => void;
}) {
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskItem['category']>('Work');
  const [priority, setPriority] = useState<TaskItem['priority']>('Medium');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workspace.tasks.filter((t) => {
      if (filter === 'open' && t.completed) return false;
      if (filter === 'done' && !t.completed) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [workspace.tasks, filter, searchQuery]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask(title.trim(), category, priority, 'Today');
    setTitle('');
  };

  const priorityColor: Record<TaskItem['priority'], string> = {
    High: 'text-[#D14338]',
    Medium: 'text-[#B87725]',
    Low: 'text-[#4A8B7A]',
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#171A2B]">Tasks</h1>
          <p className="text-[14px] text-[#6E7387] mt-1 tabular-nums">
            {workspace.tasks.filter((t) => !t.completed).length} open · {workspace.tasks.filter((t) => t.completed).length} completed
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-white border border-[#E6E8F2]">
          {(['all', 'open', 'done'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold capitalize transition-colors cursor-pointer ${
                filter === tab ? 'bg-[#ECEAFD] text-[#5250E4]' : 'text-[#6E7387] hover:text-[#171A2B]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleAdd} className="nova-card p-4 flex flex-col sm:flex-row gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a new task..."
          className="flex-1 h-10 px-3.5 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#5250E4]/30 focus:bg-white"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as TaskItem['category'])}
          className="h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13px]"
        >
          <option value="Work">Work</option>
          <option value="Personal">Personal</option>
          <option value="Health">Health</option>
          <option value="Finance">Finance</option>
        </select>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as TaskItem['priority'])}
          className="h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13px]"
        >
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
        <button
          type="submit"
          className="h-10 px-5 rounded-xl bg-[#5250E4] hover:bg-[#4442CC] text-white text-[13.5px] font-semibold cursor-pointer whitespace-nowrap"
        >
          Add Task
        </button>
      </form>

      <div className="nova-card divide-y divide-[#F1F2F8]">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-[13.5px] text-[#7D8298]">No tasks match your current filter.</div>
        ) : (
          filtered.map((task) => (
            <div key={task.id} className="flex items-center gap-3.5 px-5 py-4 hover:bg-[#FAFBFD] transition-colors">
              <button
                type="button"
                onClick={() => onToggleTask(task.id)}
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 cursor-pointer border transition-colors ${
                  task.completed
                    ? 'bg-[#5CC8B0] border-[#5CC8B0] text-white'
                    : 'border-[#C9CEE0] bg-white hover:border-[#5250E4]'
                }`}
                aria-label={`Mark ${task.title} ${task.completed ? 'incomplete' : 'complete'}`}
              >
                {task.completed && <Check className="w-3 h-3 stroke-[3]" />}
              </button>
              <div className="flex-1 min-w-0">
                <div
                  className={`text-[14.5px] font-medium truncate ${
                    task.completed ? 'line-through text-[#8E93A8]' : 'text-[#171A2B]'
                  }`}
                >
                  {task.title}
                </div>
                <div className="text-[12px] text-[#7A7F95] flex items-center gap-2 mt-0.5">
                  <span>{task.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className={priorityColor[task.priority]}>{task.priority}</span>
                  <span aria-hidden="true">·</span>
                  <span>{task.dueDate}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDeleteTask(task.id)}
                aria-label={`Delete ${task.title}`}
                className="p-2 rounded-lg text-[#959AB0] hover:text-[#D14338] hover:bg-[#FEF2F1] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* -------------------- CALENDAR VIEW -------------------- */
export function CalendarView({
  workspace,
  onAddEvent,
}: {
  workspace: WorkspaceState;
  onAddEvent: (ev: Omit<CalendarEvent, 'id'>) => void;
}) {
  const [selectedDay, setSelectedDay] = useState(16);
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('14:00');
  const [newCategory, setNewCategory] = useState<CalendarEvent['category']>('Focus');

  // June 2026 starts on Monday (index 0 in Mon-Sun grid)
  const daysInMonth = Array.from({ length: 30 }, (_, i) => i + 1);
  const selectedIso = `2026-06-${String(selectedDay).padStart(2, '0')}`;
  const selectedEvents = workspace.calendarEvents
    .filter((ev) => ev.date === selectedIso)
    .sort((a, b) => a.time.localeCompare(b.time));

  const catColor: Record<CalendarEvent['category'], string> = {
    Focus: 'bg-[#ECEAFD] text-[#5250E4]',
    Meeting: 'bg-[#E5F1FD] text-[#2F6DB3]',
    Wellness: 'bg-[#E3F6F2] text-[#2F8470]',
    Personal: 'bg-[#FCEEE8] text-[#B86240]',
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddEvent({ title: newTitle.trim(), date: selectedIso, time: newTime, category: newCategory });
    setNewTitle('');
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#171A2B]">June 2026</h1>
          <p className="text-[14px] text-[#6E7387] mt-1">Select a date to view or schedule calm commitments.</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedDay((d) => Math.max(1, d - 1))}
            aria-label="Previous date"
            className="w-9 h-9 rounded-xl bg-white border border-[#E6E8F2] flex items-center justify-center hover:bg-[#F4F5FA] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedDay(16)}
            className="h-9 px-3.5 rounded-xl bg-white border border-[#E6E8F2] text-[13px] font-semibold hover:bg-[#F4F5FA] cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setSelectedDay((d) => Math.min(30, d + 1))}
            aria-label="Next date"
            className="w-9 h-9 rounded-xl bg-white border border-[#E6E8F2] flex items-center justify-center hover:bg-[#F4F5FA] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-5 items-start">
        <div className="nova-card p-5">
          <div className="grid grid-cols-7 gap-2 mb-3 text-center text-[12px] font-semibold text-[#7A7F95]">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {daysInMonth.map((day) => {
              const iso = `2026-06-${String(day).padStart(2, '0')}`;
              const evs = workspace.calendarEvents.filter((e) => e.date === iso);
              const isSelected = day === selectedDay;
              const isToday = day === 16;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`min-h-[82px] p-2 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[#ECEAFD]/75 border-[#9C96F4]'
                      : 'bg-[#FAFBFD] border-transparent hover:border-[#DDE0F0] hover:bg-white'
                  }`}
                >
                  <span
                    className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[12.5px] font-semibold tabular-nums ${
                      isToday ? 'bg-[#5250E4] text-white' : 'text-[#2B2F45]'
                    }`}
                  >
                    {day}
                  </span>
                  <div className="space-y-1 mt-1">
                    {evs.slice(0, 2).map((e) => (
                      <div
                        key={e.id}
                        className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md truncate ${catColor[e.category]}`}
                      >
                        {e.title}
                      </div>
                    ))}
                    {evs.length > 2 && (
                      <div className="text-[10px] text-[#7A7F95] px-1">+{evs.length - 2} more</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="nova-card p-5 space-y-4">
          <div>
            <h2 className="text-[16px] font-bold text-[#171A2B]">June {selectedDay}, 2026</h2>
            <p className="text-[12.5px] text-[#7A7F95] mt-0.5 tabular-nums">{selectedEvents.length} scheduled events</p>
          </div>
          <div className="space-y-2.5">
            {selectedEvents.length === 0 ? (
              <p className="text-[13px] text-[#8E93A8] py-4">No events scheduled for this day.</p>
            ) : (
              selectedEvents.map((ev) => (
                <div key={ev.id} className="p-3 rounded-xl bg-[#F8F9FD] flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[13.5px] font-semibold text-[#171A2B]">{ev.title}</div>
                    <div className="text-[12px] text-[#7A7F95] tabular-nums">{ev.time} · {ev.category}</div>
                  </div>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSubmit} className="pt-3 border-t border-[#F0F1F7] space-y-2.5">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New event title..."
              className="w-full h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#5250E4]/30"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="h-9 px-2.5 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[12.5px] tabular-nums"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as CalendarEvent['category'])}
                className="h-9 px-2.5 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[12.5px]"
              >
                <option value="Focus">Focus</option>
                <option value="Meeting">Meeting</option>
                <option value="Wellness">Wellness</option>
                <option value="Personal">Personal</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full h-10 rounded-xl bg-[#5250E4] hover:bg-[#4442CC] text-white text-[13px] font-semibold cursor-pointer"
            >
              Add to June {selectedDay}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

/* -------------------- GOALS VIEW -------------------- */
export function GoalsView({
  workspace,
  onUpdateGoalProgress,
  onAddGoal,
}: {
  workspace: WorkspaceState;
  onUpdateGoalProgress: (id: string, progress: number) => void;
  onAddGoal: (title: string, dueDate: string, category: GoalItem['category']) => void;
}) {
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('Due Sep 30');
  const [category, setCategory] = useState<GoalItem['category']>('Career');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddGoal(title.trim(), dueDate, category);
    setTitle('');
  };

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#171A2B]">Goals</h1>
        <p className="text-[14px] text-[#6E7387] mt-1">Adjust progress directly and watch your Overview rings stay in sync.</p>
      </div>

      <form onSubmit={handleSubmit} className="nova-card p-4 flex flex-col sm:flex-row gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a meaningful goal..."
          className="flex-1 h-10 px-3.5 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#5250E4]/30"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as GoalItem['category'])}
          className="h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13px]"
        >
          <option value="Career">Career</option>
          <option value="Health">Health</option>
          <option value="Finance">Finance</option>
        </select>
        <input
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          placeholder="Due Sep 30"
          className="h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13px] w-full sm:w-[140px]"
        />
        <button
          type="submit"
          className="h-10 px-5 rounded-xl bg-[#5250E4] hover:bg-[#4442CC] text-white text-[13.5px] font-semibold cursor-pointer whitespace-nowrap"
        >
          Add Goal
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {workspace.goals.map((goal) => (
          <div key={goal.id} className="nova-card p-6 flex flex-col gap-4">
            <div className="flex items-start gap-3.5">
              <div
                style={{ backgroundColor: goal.tileBg, color: goal.iconColor }}
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              >
                {goal.icon === 'globe' && <Globe className="w-5 h-5" />}
                {goal.icon === 'run' && <RunningShoeIcon className="w-5 h-5" />}
                {goal.icon === 'coins' && <Coins className="w-5 h-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-[15.5px] font-bold text-[#171A2B]">{goal.title}</h2>
                <p className="text-[12px] text-[#7A7F95] mt-0.5">{goal.category} · {goal.dueDate}</p>
              </div>
            </div>
            {goal.notes && <p className="text-[13px] text-[#5E6379] leading-relaxed">{goal.notes}</p>}
            <div className="mt-auto space-y-2">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-[#5E6379]">Progress</span>
                <span className="font-bold text-[#171A2B] tabular-nums">{goal.progress}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={goal.progress}
                onChange={(e) => onUpdateGoalProgress(goal.id, Number(e.target.value))}
                className="w-full accent-[#5250E4] cursor-pointer"
                aria-label={`Progress for ${goal.title}`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------- FINANCE VIEW -------------------- */
export function FinanceView({
  workspace,
  onAddTransaction,
}: {
  workspace: WorkspaceState;
  onAddTransaction: (title: string, category: string, amount: number) => void;
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Living & Groceries');
  const [amount, setAmount] = useState('');

  const data = workspace.financeByPeriod['This Month'];
  const totalSpent = data.categories.reduce((acc, c) => acc + c.amount, 0);
  const remaining = Math.max(0, data.budget - totalSpent);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!title.trim() || !numeric || numeric <= 0) return;
    onAddTransaction(title.trim(), category, numeric);
    setTitle('');
    setAmount('');
  };

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#171A2B]">Finance</h1>
        <p className="text-[14px] text-[#6E7387] mt-1">Track monthly spending categories and keep calm clarity over your budget.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="nova-card p-5">
          <div className="text-[12.5px] font-medium text-[#7A7F95]">Spent This Month</div>
          <div className="text-[28px] font-bold text-[#171A2B] tabular-nums mt-1">${totalSpent.toLocaleString()}</div>
        </div>
        <div className="nova-card p-5">
          <div className="text-[12.5px] font-medium text-[#7A7F95]">Monthly Budget</div>
          <div className="text-[28px] font-bold text-[#171A2B] tabular-nums mt-1">${data.budget.toLocaleString()}</div>
        </div>
        <div className="nova-card p-5">
          <div className="text-[12.5px] font-medium text-[#7A7F95]">Remaining</div>
          <div className="text-[28px] font-bold text-[#4EB89F] tabular-nums mt-1">${remaining.toLocaleString()}</div>
        </div>
      </div>

      <form onSubmit={handleAdd} className="nova-card p-4 flex flex-col sm:flex-row gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Log an expense (e.g., Coffee shop)"
          className="flex-1 h-10 px-3.5 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#5250E4]/30"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13px]"
        >
          {data.categories.map((c) => (
            <option key={c.id} value={c.label}>{c.label}</option>
          ))}
        </select>
        <input
          type="number"
          min={1}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount $"
          className="h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13px] tabular-nums sm:w-[130px]"
        />
        <button
          type="submit"
          className="h-10 px-5 rounded-xl bg-[#5250E4] hover:bg-[#4442CC] text-white text-[13.5px] font-semibold cursor-pointer whitespace-nowrap"
        >
          Add Expense
        </button>
      </form>

      <div className="nova-card overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#F0F1F7] text-[12px] font-semibold text-[#7A7F95]">
              <th className="py-3.5 px-5">Transaction</th>
              <th className="py-3.5 px-5">Category</th>
              <th className="py-3.5 px-5">Date</th>
              <th className="py-3.5 px-5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F4F5FA] text-[13.5px]">
            {workspace.transactions.map((tx) => (
              <tr key={tx.id} className="hover:bg-[#FAFBFD]">
                <td className="py-3.5 px-5 font-semibold text-[#171A2B]">{tx.title}</td>
                <td className="py-3.5 px-5 text-[#5E6379]">{tx.category}</td>
                <td className="py-3.5 px-5 text-[#7A7F95] tabular-nums">{tx.date}</td>
                <td
                  className={`py-3.5 px-5 text-right font-semibold tabular-nums ${
                    tx.type === 'income' ? 'text-[#4EB89F]' : 'text-[#171A2B]'
                  }`}
                >
                  {tx.type === 'income' ? '+' : '-'}${tx.amount.toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------- WELLNESS VIEW -------------------- */
export function WellnessView({
  workspace,
  onIncrementHabit,
  onUpdateWellnessMetric,
}: {
  workspace: WorkspaceState;
  onIncrementHabit: (id: string) => void;
  onUpdateWellnessMetric: (id: WellnessMetric['id'], value: number) => void;
}) {
  const score = Math.round(
    workspace.wellnessMetrics.reduce((acc, m) => {
      const weights: Record<string, number> = { energy: 0.3, mindfulness: 0.25, sleep: 0.3, activity: 0.15 };
      return acc + m.value * (weights[m.id] ?? 0.25);
    }, 0)
  );

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#171A2B]">Wellness &amp; Habits</h1>
        <p className="text-[14px] text-[#6E7387] mt-1">Tune your daily check-in sliders and tap habits to log progress.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="nova-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-bold text-[#171A2B]">Daily Check-in</h2>
            <span className="text-[22px] font-bold text-[#5250E4] tabular-nums">{score} / 100</span>
          </div>
          {workspace.wellnessMetrics.map((m) => (
            <div key={m.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-[13.5px]">
                <span className="font-semibold text-[#2E3247]">{m.label}</span>
                <span className="font-bold text-[#171A2B] tabular-nums">{m.value}</span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                value={m.value}
                onChange={(e) => onUpdateWellnessMetric(m.id, Number(e.target.value))}
                style={{ accentColor: m.color }}
                className="w-full cursor-pointer"
              />
            </div>
          ))}
        </div>

        <div className="nova-card p-6 space-y-4">
          <h2 className="text-[17px] font-bold text-[#171A2B]">Weekly Habits</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {workspace.habits.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => onIncrementHabit(h.id)}
                className="p-4 rounded-2xl bg-[#F8F9FD] hover:bg-[#F0F1FB] transition-colors flex items-center gap-3 text-left cursor-pointer"
              >
                <div
                  style={{ backgroundColor: h.trackColor, color: h.color }}
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                >
                  {h.icon === 'workout' && <Dumbbell className="w-5 h-5" />}
                  {h.icon === 'read' && <BookOpen className="w-5 h-5" />}
                  {h.icon === 'hydrate' && <Droplet className="w-5 h-5" />}
                  {h.icon === 'sleep' && <Moon className="w-5 h-5" />}
                </div>
                <div>
                  <div className="text-[14px] font-bold text-[#171A2B]">{h.label}</div>
                  <div className="text-[12.5px] text-[#6E7387] tabular-nums">
                    {h.current}/{h.target} {h.unit}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------- DOCUMENTS VIEW -------------------- */
export function DocumentsView({
  workspace,
  searchQuery,
  onOpenDocument,
  onAddDocument,
  onDeleteDocument,
}: {
  workspace: WorkspaceState;
  searchQuery: string;
  onOpenDocument: (doc: DocumentItem) => void;
  onAddDocument: (title: string, type: DocumentItem['type'], summary: string) => void;
  onDeleteDocument: (docId: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<DocumentItem['type']>('doc');

  const docs = workspace.documents.filter((d) => {
    const q = searchQuery.trim().toLowerCase();
    return !q || d.title.toLowerCase().includes(q) || d.summary.toLowerCase().includes(q);
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddDocument(title.trim(), type, 'Personal note created inside NovaNest.');
    setTitle('');
  };

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#171A2B]">Documents</h1>
        <p className="text-[14px] text-[#6E7387] mt-1">Shared plans, itineraries, and personal reference notes.</p>
      </div>

      <form onSubmit={handleCreate} className="nova-card p-4 flex flex-col sm:flex-row gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New document title..."
          className="flex-1 h-10 px-3.5 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#5250E4]/30"
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as DocumentItem['type'])}
          className="h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13px]"
        >
          <option value="doc">Document</option>
          <option value="pdf">PDF</option>
          <option value="drive">Drive File</option>
        </select>
        <button
          type="submit"
          className="h-10 px-5 rounded-xl bg-[#5250E4] hover:bg-[#4442CC] text-white text-[13.5px] font-semibold cursor-pointer whitespace-nowrap"
        >
          Create File
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {docs.map((doc) => (
          <div key={doc.id} className="nova-card nova-card-hover p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <FileTypeIcon type={doc.type} />
              <button
                type="button"
                onClick={() => onDeleteDocument(doc.id)}
                aria-label={`Delete ${doc.title}`}
                className="p-1.5 rounded-lg text-[#959AB0] hover:text-[#D14338] hover:bg-[#FEF2F1] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <div>
              <h2 className="text-[15.5px] font-bold text-[#171A2B]">{doc.title}</h2>
              <p className="text-[12.5px] text-[#6E7387] mt-1 line-clamp-2">{doc.summary}</p>
            </div>
            <div className="mt-auto pt-3 border-t border-[#F2F3F9] flex items-center justify-between">
              <div className="flex items-center -space-x-2">
                {doc.collaborators.map((cid) => (
                  <PersonAvatar key={cid} id={cid} size={24} className="ring-[1.5px] ring-white" />
                ))}
              </div>
              <button
                type="button"
                onClick={() => onOpenDocument(doc)}
                className="text-[12.5px] font-semibold text-[#5250E4] hover:underline cursor-pointer"
              >
                Open
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------- AI ASSISTANT VIEW (Local Workspace Summary) -------------------- */
export function AssistantView({ workspace }: { workspace: WorkspaceState }) {
  const [input, setInput] = useState('');
  const openTasks = workspace.tasks.filter((t) => !t.completed).length;
  const totalFocus = workspace.weeklyFocus.reduce((a, b) => a + b.minutes, 0);
  const spent = workspace.financeByPeriod['This Month'].categories.reduce((a, b) => a + b.amount, 0);
  const budget = workspace.financeByPeriod['This Month'].budget;

  const [messages, setMessages] = useState<{ id: string; role: 'assistant' | 'user'; text: string }[]>([
    {
      id: 'm-1',
      role: 'assistant',
      text: `Hi ${workspace.profile.firstName}! Here’s your calm snapshot for today: you have ${openTasks} open tasks, ${formatMinutes(totalFocus)} of focus logged this week, and $${spent.toLocaleString()} spent of your $${budget.toLocaleString()} monthly budget.`,
    },
  ]);

  const buildLocalReply = (prompt: string) => {
    const p = prompt.toLowerCase();
    if (p.includes('budget') || p.includes('finance') || p.includes('spend') || p.includes('subscription')) {
      return `You’ve spent $${spent.toLocaleString()} of $${budget.toLocaleString()} (${Math.round((spent / budget) * 100)}%). Reviewing the two unused subscriptions (StreamPro Bundle $18 and CloudNote Plus $10) could save about $28/month.`;
    }
    if (p.includes('focus') || p.includes('schedule') || p.includes('today')) {
      return `Your strongest focus day this week was Tuesday (${formatMinutes(Math.max(...workspace.weeklyFocus.map((d) => d.minutes)))}). Today starts with Deep Work at 09:00 and finishes with Gym Workout at 17:00.`;
    }
    if (p.includes('habit') || p.includes('wellness')) {
      const done = workspace.habits.filter((h) => h.current >= h.target).length;
      return `You’ve already completed ${done} of ${workspace.habits.length} weekly habit goals. Adding 1 more Workout session and 1L of hydration brings you to a full sweep.`;
    }
    return `Right now you have ${openTasks} open tasks, ${workspace.goals.length} active goals, and ${workspace.documents.length} recent documents. Try asking about your budget, today’s schedule, or weekly habits.`;
  };

  const send = (text: string) => {
    if (!text.trim()) return;
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: text.trim() },
      { id: `a-${Date.now() + 1}`, role: 'assistant', text: buildLocalReply(text) },
    ]);
    setInput('');
  };

  return (
    <div className="space-y-5 pb-8 max-w-4xl">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-[#ECEAFD] text-[#5250E4] flex items-center justify-center">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-[24px] font-bold tracking-[-0.02em] text-[#171A2B]">AI Assistant</h1>
          <p className="text-[13px] text-[#6E7387]">Instant workspace summaries based on your live local dashboard state.</p>
        </div>
      </div>

      <div className="nova-card p-5 space-y-4 min-h-[380px] flex flex-col">
        <div className="flex-1 space-y-3 overflow-y-auto">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#5250E4] text-white'
                    : 'bg-[#F5F6FC] text-[#22263B]'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          {['Summarize my budget', 'Check today’s focus', 'How are my habits?'].map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => send(q)}
              className="text-[12px] font-semibold text-[#5250E4] bg-[#ECEAFD] hover:bg-[#E1DEFC] px-3 py-1.5 rounded-full cursor-pointer transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex items-center gap-2 pt-2 border-t border-[#F0F1F7]"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your schedule, habits, or budget..."
            className="flex-1 h-11 px-4 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#5250E4]/30 focus:bg-white"
          />
          <button
            type="submit"
            className="h-11 px-4 rounded-xl bg-[#5250E4] hover:bg-[#4442CC] text-white flex items-center gap-1.5 text-[13.5px] font-semibold cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}

/* -------------------- SETTINGS VIEW -------------------- */
export function SettingsView({
  workspace,
  onUpdateProfile,
  onResetWorkspace,
}: {
  workspace: WorkspaceState;
  onUpdateProfile: (firstName: string, fullName: string, focusMinutes: number) => void;
  onResetWorkspace: () => void;
}) {
  const [firstName, setFirstName] = useState(workspace.profile.firstName);
  const [fullName, setFullName] = useState(workspace.profile.fullName);
  const [focusMins, setFocusMins] = useState(workspace.profile.focusSessionMinutes);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile(firstName.trim() || 'Emily', fullName.trim() || 'Emily Carter', Math.max(5, Math.min(120, focusMins)));
  };

  return (
    <div className="space-y-5 pb-8 max-w-2xl">
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#171A2B]">Settings</h1>
        <p className="text-[14px] text-[#6E7387] mt-1">Customize your profile greeting and focus timer defaults.</p>
      </div>

      <form onSubmit={handleSave} className="nova-card p-6 space-y-4">
        <div className="flex items-center gap-4 pb-3 border-b border-[#F0F1F7]">
          <PersonAvatar id="emily" size={56} />
          <div>
            <div className="text-[16px] font-bold text-[#171A2B]">{workspace.profile.fullName}</div>
            <div className="text-[13px] text-[#7A7F95]">{workspace.profile.email} · {workspace.profile.plan}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[12.5px] font-medium text-[#5E6379] mb-1">Greeting Name</label>
            <input
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px]"
            />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-[#5E6379] mb-1">Display Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[12.5px] font-medium text-[#5E6379] mb-1">
            Default Focus Timer (minutes)
          </label>
          <input
            type="number"
            min={5}
            max={120}
            value={focusMins}
            onChange={(e) => setFocusMins(Number(e.target.value))}
            className="w-32 h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px] tabular-nums"
          />
        </div>

        <div className="flex items-center justify-between pt-3">
          <button
            type="button"
            onClick={onResetWorkspace}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-[#E6E8F2] text-[13px] font-semibold text-[#6E7387] hover:text-[#D14338] hover:border-[#F5CFCB] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Demo Data</span>
          </button>
          <button
            type="submit"
            className="h-10 px-6 rounded-xl bg-[#5250E4] hover:bg-[#4442CC] text-white text-[13.5px] font-semibold cursor-pointer"
          >
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}

/* -------------------- HELP VIEW -------------------- */
export function HelpView() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const faqs = [
    {
      q: 'How does the Focus timer work?',
      a: 'Click the play button next to your active Deep Work block on the Overview card to start a live countdown. You can change the default duration in Settings.',
    },
    {
      q: 'Are my changes saved automatically?',
      a: 'Yes. Every task toggle, habit increment, goal slider, expense entry, and note is automatically stored in your browser’s local storage.',
    },
    {
      q: 'How do AI Recommendations work?',
      a: 'Clicking any suggestion card applies a real workspace action — adding calm morning focus blocks, jumping to Finance to review unused subscriptions, or scheduling a weekend reset on your calendar.',
    },
    {
      q: 'Is there a quick search shortcut?',
      a: 'Press ⌘K (or Ctrl+K on Windows) anywhere inside NovaNest to jump straight into global search across tasks, documents, goals, and focus blocks.',
    },
  ];

  return (
    <div className="space-y-5 pb-8 max-w-2xl">
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#171A2B]">Help &amp; Support</h1>
        <p className="text-[14px] text-[#6E7387] mt-1">Quick answers and keyboard shortcuts for NovaNest.</p>
      </div>

      <div className="nova-card divide-y divide-[#F0F1F7]">
        {faqs.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q} className="p-5">
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full flex items-center justify-between text-left gap-3 cursor-pointer"
              >
                <span className="text-[15px] font-semibold text-[#171A2B]">{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#7A7F95] transition-transform shrink-0 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && <p className="mt-2.5 text-[13.5px] text-[#62677E] leading-relaxed">{item.a}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
