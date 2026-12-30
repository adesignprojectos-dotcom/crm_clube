import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Play,
  Pause,
  Check,
  Dumbbell,
  BookOpen,
  Droplet,
  Moon,
  Globe,
  Coins,
  MoreHorizontal,
  Sparkles,
  Lightbulb,
  CreditCard,
  Leaf,
  Copy,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import {
  AIRecommendation,
  DocumentItem,
  FinancePeriod,
  FocusBlock,
  HabitItem,
  NavPage,
  WorkspaceState,
} from '../types/novanest';
import { formatMinutes } from '../data/seedData';
import { FileTypeIcon, PersonAvatar, RunningShoeIcon, SunGreetingIcon } from './Icons';

interface OverviewViewProps {
  workspace: WorkspaceState;
  financePeriod: FinancePeriod;
  onChangeFinancePeriod: (p: FinancePeriod) => void;
  onNavigate: (page: NavPage) => void;
  onToggleFocusStatus: (id: string) => void;
  onIncrementHabit: (id: string) => void;
  onSelectWeekDay: (day: string) => void;
  onApplyRecommendation: (rec: AIRecommendation) => void;
  onOpenDocument: (doc: DocumentItem) => void;
  onDuplicateDocument: (docId: string) => void;
  onDeleteDocument: (docId: string) => void;
  onNotify: (msg: string) => void;
}

const DAY_LABELS: Record<number, string> = {
  [-1]: 'Sun, Jun 15',
  0: 'Mon, Jun 16',
  1: 'Tue, Jun 17',
};

const HERO_BANNER_SRC = '/src/assets/images/hero_pastel_sanctuary_1798082517749.jpg';

function HabitRing({ habit, onClick }: { habit: HabitItem; onClick: () => void }) {
  const size = 72;
  const stroke = 5.8;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const pct = Math.min(1, habit.current / habit.target);
  const dashOffset = circ * (1 - pct);

  const renderIcon = () => {
    switch (habit.icon) {
      case 'workout':
        return <Dumbbell className="w-[16px] h-[16px] xl:w-[20px] xl:h-[20px] text-[#353950]" />;
      case 'read':
        return <BookOpen className="w-[15px] h-[15px] xl:w-[19px] xl:h-[19px] text-[#4C566A]" />;
      case 'hydrate':
        return <Droplet className="w-[15px] h-[15px] xl:w-[19px] xl:h-[19px] text-[#4A96EA] fill-[#4A96EA]/85" />;
      case 'sleep':
        return <Moon className="w-[15px] h-[15px] xl:w-[19px] xl:h-[19px] text-[#4A4E65] fill-[#4A4E65]/90" />;
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      title={`Click to log ${habit.label.toLowerCase()} (${habit.current}/${habit.target} ${habit.unit})`}
      className="group flex flex-col items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5250E4] rounded-2xl py-0.5 cursor-pointer transition-transform active:scale-95 min-w-0"
    >
      <div className="relative flex items-center justify-center w-[50px] h-[50px] sm:w-[64px] sm:h-[64px] lg:w-[52px] lg:h-[52px] xl:w-[70px] xl:h-[70px]">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#EEF0F7"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={habit.color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
            className="transition-all duration-300 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center group-hover:scale-110 transition-transform duration-150">
          {renderIcon()}
        </div>
      </div>
      <div className="mt-2 text-[13px] xl:text-[14.5px] font-bold text-[#171A2B] tabular-nums leading-tight">
        {habit.current}/{habit.target}
      </div>
      <div className="mt-0.5 text-[10.5px] xl:text-[11.5px] font-medium text-[#70758B] truncate max-w-full">
        {habit.label}
      </div>
    </button>
  );
}

function FinanceDonut({ spent, budget }: { spent: number; budget: number }) {
  const size = 90;
  const stroke = 8.5;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
  const dashOffset = circ * (1 - pct / 100);

  return (
    <div className="relative flex items-center justify-center shrink-0 w-[72px] h-[72px] xl:w-[88px] xl:h-[88px]">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#ECEDF5"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#65CBB2"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-[14.5px] xl:text-[17px] font-bold text-[#171A2B] tabular-nums">{pct}%</span>
      </div>
    </div>
  );
}

function WellnessScoreRing({ score }: { score: number }) {
  const size = 100;
  const stroke = 8.5;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ * (1 - Math.min(100, Math.max(0, score)) / 100);

  return (
    <div className="relative flex items-center justify-center shrink-0 w-[82px] h-[82px] xl:w-[98px] xl:h-[98px]">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
        <defs>
          <linearGradient id="wellnessGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#60C8B0" />
            <stop offset="40%" stopColor="#67A9F4" />
            <stop offset="78%" stopColor="#9A83F2" />
            <stop offset="100%" stopColor="#C29AF8" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#EEF0F7"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#wellnessGrad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[19px] xl:text-[23px] font-bold text-[#171A2B] tabular-nums leading-none">{score}</span>
        <span className="text-[9px] xl:text-[10px] font-medium text-[#70758B] mt-0.5 leading-tight">Wellness Score</span>
      </div>
    </div>
  );
}

export function OverviewView({
  workspace,
  financePeriod,
  onChangeFinancePeriod,
  onNavigate,
  onToggleFocusStatus,
  onIncrementHabit,
  onSelectWeekDay,
  onApplyRecommendation,
  onOpenDocument,
  onDuplicateDocument,
  onDeleteDocument,
  onNotify,
}: OverviewViewProps) {
  const [dayOffset, setDayOffset] = useState(0);
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [openDocMenuId, setOpenDocMenuId] = useState<string | null>(null);
  const [activeTimerId, setActiveTimerId] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(workspace.profile.focusSessionMinutes * 60);
  const [bannerFailed, setBannerFailed] = useState(false);

  const periodRef = useRef<HTMLDivElement>(null);
  const docMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeTimerId) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setActiveTimerId(null);
          onNotify('Focus session complete — take a short breather.');
          return workspace.profile.focusSessionMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeTimerId, onNotify, workspace.profile.focusSessionMinutes]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (periodRef.current && !periodRef.current.contains(e.target as Node)) {
        setPeriodMenuOpen(false);
      }
      if (docMenuRef.current && !docMenuRef.current.contains(e.target as Node)) {
        setOpenDocMenuId(null);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const visibleFocusBlocks: FocusBlock[] = workspace.focusBlocks
    .filter((b) => b.dayOffset === dayOffset)
    .sort((a, b) => a.time.localeCompare(b.time));

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const togglePlayTimer = (blockId: string) => {
    if (activeTimerId === blockId) {
      setActiveTimerId(null);
    } else {
      setActiveTimerId(blockId);
      setSecondsLeft(workspace.profile.focusSessionMinutes * 60);
      onNotify('Focus timer started.');
    }
  };

  const financeData = workspace.financeByPeriod[financePeriod];
  const financeSpent = financeData.categories.reduce((acc, c) => acc + c.amount, 0);

  const totalWeeklyMinutes = workspace.weeklyFocus.reduce((acc, d) => acc + d.minutes, 0);
  const maxWeeklyMinutes = Math.max(...workspace.weeklyFocus.map((d) => d.minutes), 60);

  const weightedWellness = Math.round(
    workspace.wellnessMetrics.reduce((acc, m) => {
      const weights: Record<string, number> = {
        energy: 0.3,
        mindfulness: 0.25,
        sleep: 0.3,
        activity: 0.15,
      };
      return acc + m.value * (weights[m.id] ?? 0.25);
    }, 0)
  );

  const cycleDay = (dir: -1 | 1) => {
    setDayOffset((prev) => {
      const next = prev + dir;
      if (next > 1) return -1;
      if (next < -1) return 1;
      return next;
    });
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Seamless Borderless Greeting Hero Band matching the reference screenshot */}
      <section className="relative overflow-hidden rounded-[20px] min-h-[118px] flex flex-col md:flex-row md:items-center justify-between gap-4 py-4 px-1 sm:px-2">
        {/* Generated 3D pastel architectural landscape blended seamlessly on the right */}
        <div
          className="absolute inset-y-0 right-0 w-full md:w-[66%] pointer-events-none select-none overflow-hidden rounded-r-[20px]"
          aria-hidden="true"
        >
          {!bannerFailed ? (
            <img
              src={HERO_BANNER_SRC}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setBannerFailed(true)}
              className="w-full h-full object-cover object-[72%_66%] opacity-95"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-r from-[#F6F7FC] via-[#EBE8FB] to-[#DDE5F7]" />
          )}
          {/* Seamless left fade into #F6F7FC canvas hiding any image edge */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, #F6F7FC 0%, #F6F7FC 24%, rgba(246,247,252,0.82) 38%, rgba(246,247,252,0.22) 55%, rgba(246,247,252,0) 72%)',
            }}
          />
          {/* Subtle top/bottom feather */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(246,247,252,0.45) 0%, rgba(246,247,252,0) 24%, rgba(246,247,252,0) 80%, rgba(246,247,252,0.5) 100%)',
            }}
          />
        </div>

        {/* Left greeting copy directly on canvas */}
        <div className="relative z-10 max-w-xl">
          <h1 className="flex items-center gap-2.5 text-[28px] sm:text-[36px] font-bold tracking-[-0.028em] text-[#171A2B] leading-[1.12]">
            <span>Good morning, {workspace.profile.firstName}</span>
            <SunGreetingIcon className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 -mt-0.5" />
          </h1>
          <p className="mt-1.5 text-[14.5px] sm:text-[15.5px] text-[#5B6076] font-normal">
            A calmer, more intentional day starts here.
          </p>
        </div>

        {/* Right soft frosted quote pill */}
        <div className="relative z-10 md:text-center bg-white/55 backdrop-blur-md rounded-[22px] px-5 py-3 mr-2 sm:mr-4 self-start md:self-center shrink-0">
          <p className="text-[14px] font-semibold text-[#1E2235] leading-snug">
            Progress over
            <br />
            perfection.
          </p>
          <p className="text-[10.5px] text-[#5B6076] mt-0.5">You&apos;re building a life you love.</p>
        </div>
      </section>

      {/* Main 3-Column Bento Grid — active from lg (1024px) with exact screenshot staggered layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.06fr_1.06fr_0.98fr] gap-4 xl:gap-[18px] items-stretch">
        {/* COLUMN 1 (Left): Today's Focus (tall) + Recent Documents (bottom) */}
        <div className="flex flex-col gap-4 xl:gap-[18px] md:col-span-2 lg:col-span-1">
          {/* Today's Focus */}
          <section className="nova-card p-4 xl:p-5 flex-1 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-5">
              <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#171A2B]">
                Today&apos;s Focus
              </h2>
              <div className="flex items-center gap-0.5">
                {dayOffset !== 0 && (
                  <button
                    type="button"
                    onClick={() => cycleDay(-1)}
                    aria-label="Previous day"
                    className="p-1 rounded-lg text-[#6E7387] hover:bg-[#F3F4FA] hover:text-[#171A2B] cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => cycleDay(1)}
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#555A70] hover:text-[#171A2B] px-1.5 py-1 rounded-lg hover:bg-[#F4F5FA] transition-colors cursor-pointer"
                >
                  <span>{DAY_LABELS[dayOffset]}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#7A7F95]" />
                </button>
              </div>
            </div>

            {visibleFocusBlocks.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
                <p className="text-[13.5px] text-[#7A7F95]">No focus blocks planned for this day.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('planner')}
                  className="mt-2 text-[13px] font-semibold text-[#5250E4] hover:underline cursor-pointer"
                >
                  Open Planner
                </button>
              </div>
            ) : (
              <div className="relative flex-1 flex flex-col justify-between py-1">
                <div
                  className="absolute left-[58.5px] top-4 bottom-4 w-[1.5px] bg-[#ECEDF6]"
                  aria-hidden="true"
                />
                <div className="flex-1 flex flex-col justify-between gap-2.5">
                  {visibleFocusBlocks.map((block) => {
                    const isTimerRunning = activeTimerId === block.id;
                    const isActiveRow = block.status === 'active';
                    const isInProgress = block.status === 'in-progress';
                    const isDone = block.status === 'done';

                    return (
                      <div key={block.id} className="relative flex items-center gap-4 min-h-[48px]">
                        <span className="w-[43px] text-[12.5px] font-medium text-[#5E6379] tabular-nums shrink-0">
                          {block.time}
                        </span>

                        <span
                          style={{ backgroundColor: isDone ? '#C4C8DA' : block.dotColor }}
                          className={`relative z-10 w-[10.5px] h-[10.5px] rounded-full shrink-0 ring-[4px] ring-white transition-transform ${
                            isTimerRunning ? 'scale-125' : ''
                          }`}
                        />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[14.5px] font-semibold truncate transition-colors ${
                                isDone ? 'text-[#8E93A8] line-through' : 'text-[#171A2B]'
                              }`}
                            >
                              {block.title}
                            </span>
                            {isTimerRunning && (
                              <span className="text-[11px] font-semibold text-[#5250E4] tabular-nums bg-[#ECEAFD] px-2 py-0.5 rounded-full">
                                {formatTimer(secondsLeft)}
                              </span>
                            )}
                          </div>
                          <div className="text-[12px] text-[#7D8298] truncate">{block.subtitle}</div>
                        </div>

                        {isActiveRow && !isDone ? (
                          <button
                            type="button"
                            onClick={() => togglePlayTimer(block.id)}
                            aria-label={isTimerRunning ? `Pause ${block.title}` : `Start ${block.title} timer`}
                            className="w-[34px] h-[34px] rounded-full bg-[#EAE8FC] hover:bg-[#DEDAFB] text-[#5250E4] flex items-center justify-center shrink-0 transition-all cursor-pointer active:scale-95"
                          >
                            {isTimerRunning ? (
                              <Pause className="w-3.5 h-3.5 fill-[#5250E4]" />
                            ) : (
                              <Play className="w-3.5 h-3.5 fill-[#5250E4] ml-0.5" />
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onToggleFocusStatus(block.id)}
                            aria-label={isDone ? `Mark ${block.title} incomplete` : `Mark ${block.title} complete`}
                            className={`w-[22px] h-[22px] rounded-full flex items-center justify-center shrink-0 mr-1.5 transition-all cursor-pointer ${
                              isDone
                                ? 'bg-[#5CC8B0] border border-[#5CC8B0] text-white'
                                : isInProgress
                                ? 'border-[1.6px] border-[#C9CEE0] bg-white'
                                : 'border-[1.6px] border-[#D2D6E6] bg-white hover:border-[#8C83EC]'
                            }`}
                          >
                            {isDone && <Check className="w-3 h-3 stroke-[2.8]" />}
                            {isInProgress && !isDone && (
                              <span className="w-[10px] h-[10px] rounded-full bg-[#C7CBD9]" />
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Recent Documents */}
          <section className="nova-card p-4 xl:p-5 flex flex-col shrink-0">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[#171A2B]">
                Recent Documents
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('documents')}
                className="text-[12px] font-semibold text-[#5250E4] hover:underline cursor-pointer whitespace-nowrap"
              >
                View All
              </button>
            </div>

            <div className="space-y-2.5 flex-1 flex flex-col justify-center" ref={docMenuRef}>
              {workspace.documents.slice(0, 3).map((doc) => (
                <div
                  key={doc.id}
                  className="group relative flex items-center gap-3 p-1.5 -mx-1.5 rounded-xl hover:bg-[#F7F8FC] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenDocument(doc)}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <FileTypeIcon type={doc.type} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-semibold text-[#171A2B] truncate group-hover:text-[#5250E4] transition-colors">
                        {doc.title}
                      </div>
                      <div className="text-[11.5px] text-[#7D8298] mt-0.5">{doc.editedAgo}</div>
                    </div>
                  </button>

                  <div className="flex items-center -space-x-1.5 shrink-0 pr-0.5">
                    {doc.collaborators.map((cid) => (
                      <PersonAvatar key={cid} id={cid} size={23} className="ring-[1.5px] ring-white" />
                    ))}
                  </div>

                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => setOpenDocMenuId((prev) => (prev === doc.id ? null : doc.id))}
                      aria-label={`Actions for ${doc.title}`}
                      className="p-1.5 rounded-lg text-[#7D8298] hover:text-[#171A2B] hover:bg-[#ECEEF7] transition-colors cursor-pointer"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    {openDocMenuId === doc.id && (
                      <div className="absolute right-0 top-[32px] w-[152px] bg-white rounded-xl border border-[#E6E8F2] shadow-lg p-1.5 z-30">
                        <button
                          type="button"
                          onClick={() => {
                            onOpenDocument(doc);
                            setOpenDocMenuId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[12.5px] text-[#353950] hover:bg-[#F4F5FA] cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDuplicateDocument(doc.id);
                            setOpenDocMenuId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[12.5px] text-[#353950] hover:bg-[#F4F5FA] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Duplicate</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteDocument(doc.id);
                            setOpenDocMenuId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[12.5px] text-[#D14338] hover:bg-[#FEF2F1] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* COLUMN 2 (Middle): Habit Tracker + Upcoming Goals (flex) + This Week (compact bottom) */}
        <div className="flex flex-col gap-4 xl:gap-[18px]">
          {/* Habit Tracker */}
          <section className="nova-card p-4 xl:p-5 shrink-0">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <h2 className="text-[15.5px] xl:text-[16px] font-bold tracking-[-0.015em] text-[#171A2B]">
                Habit Tracker
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('wellness')}
                className="text-[12px] font-semibold text-[#5250E4] hover:underline cursor-pointer whitespace-nowrap"
              >
                View All
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5 xl:gap-2 pt-0.5">
              {workspace.habits.map((habit) => (
                <HabitRing
                  key={habit.id}
                  habit={habit}
                  onClick={() => onIncrementHabit(habit.id)}
                />
              ))}
            </div>
          </section>

          {/* Upcoming Goals */}
          <section className="nova-card p-4 xl:p-5 flex-1 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[#171A2B]">
                Upcoming Goals
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('goals')}
                className="text-[12px] font-semibold text-[#5250E4] hover:underline cursor-pointer whitespace-nowrap"
              >
                See All
              </button>
            </div>

            <div className="flex-1 flex flex-col justify-between gap-3">
              {workspace.goals.slice(0, 3).map((goal) => (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => onNavigate('goals')}
                  className="w-full flex items-center gap-2.5 xl:gap-3 text-left group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5250E4] rounded-xl p-1 -m-1 hover:bg-[#F8F9FD] transition-colors"
                >
                  <div
                    style={{ backgroundColor: goal.tileBg, color: goal.iconColor }}
                    className="w-[36px] h-[36px] xl:w-[40px] xl:h-[40px] rounded-xl flex items-center justify-center shrink-0"
                  >
                    {goal.icon === 'globe' && <Globe className="w-[18px] h-[18px] xl:w-[19px] xl:h-[19px]" />}
                    {goal.icon === 'run' && <RunningShoeIcon className="w-[19px] h-[19px] xl:w-[20px] xl:h-[20px]" />}
                    {goal.icon === 'coins' && <Coins className="w-[18px] h-[18px] xl:w-[19px] xl:h-[19px]" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] xl:text-[13.5px] font-semibold text-[#171A2B] group-hover:text-[#5250E4] transition-colors truncate">
                      {goal.title}
                    </div>
                    <div className="flex items-center gap-2 xl:gap-2.5 mt-1.5">
                      <div className="flex-1 min-w-[40px] h-[5.5px] rounded-full bg-[#ECEEF6] overflow-hidden">
                        <div
                          style={{ width: `${goal.progress}%`, backgroundColor: goal.color }}
                          className="h-full rounded-full transition-all duration-300"
                        />
                      </div>
                      <span className="text-[11px] xl:text-[11.5px] font-medium text-[#5E6379] tabular-nums shrink-0 w-[26px] xl:w-[28px] text-right">
                        {goal.progress}%
                      </span>
                      <span className="text-[10.5px] xl:text-[11px] text-[#83889E] shrink-0 whitespace-nowrap">
                        {goal.dueDate}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* This Week Focus Chart */}
          <section className="nova-card p-4 xl:p-5 shrink-0 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2 mb-3">
              <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[#171A2B]">
                This Week
              </h2>
              <div className="text-right">
                <div className="text-[17px] font-bold text-[#171A2B] tabular-nums leading-tight">
                  {formatMinutes(totalWeeklyMinutes)}
                </div>
                <div className="text-[11px] text-[#7D8298]">Total focus time</div>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 items-end h-[112px] pt-7">
              {workspace.weeklyFocus.map((item) => {
                const isSelected = workspace.selectedWeekDay === item.day;
                const heightPct = Math.max(20, Math.round((item.minutes / maxWeeklyMinutes) * 100));
                return (
                  <button
                    key={item.day}
                    type="button"
                    onClick={() => onSelectWeekDay(item.day)}
                    aria-label={`${item.fullDay}: ${formatMinutes(item.minutes)}`}
                    className="group relative flex flex-col items-center justify-end h-full cursor-pointer focus:outline-none"
                  >
                    {isSelected && (
                      <span className="absolute -top-6 whitespace-nowrap text-[10.5px] font-semibold text-[#5C53D8] bg-[#F1EEFE] px-2 py-0.5 rounded-md tabular-nums">
                        {formatMinutes(item.minutes)}
                      </span>
                    )}
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-[24px] rounded-t-md rounded-b-[3px] transition-all duration-200 ${
                        isSelected
                          ? 'bg-[#A495F5]'
                          : 'bg-[#E2DEFC] group-hover:bg-[#C6BEFA]'
                      }`}
                    />
                    <span
                      className={`mt-2 text-[11px] font-medium transition-colors ${
                        isSelected ? 'text-[#171A2B] font-semibold' : 'text-[#7A7F95]'
                      }`}
                    >
                      {item.day}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* COLUMN 3 (Right): Finances + AI Recommendations (flex) + Wellness (compact bottom) */}
        <div className="flex flex-col gap-4 xl:gap-[18px]">
          {/* Finances */}
          <section className="nova-card p-4 xl:p-5 shrink-0">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[#171A2B]">
                Finances
              </h2>

              <div className="relative" ref={periodRef}>
                <button
                  type="button"
                  onClick={() => setPeriodMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5E6379] hover:text-[#171A2B] px-2 py-1 rounded-lg hover:bg-[#F3F4FA] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{financePeriod}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#7A7F95]" />
                </button>
                {periodMenuOpen && (
                  <div className="absolute right-0 top-[30px] w-[140px] bg-white rounded-xl border border-[#E6E8F2] shadow-lg p-1 z-30">
                    {(['This Month', 'Last Month', 'This Quarter'] as FinancePeriod[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          onChangeFinancePeriod(p);
                          setPeriodMenuOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-lg text-[12px] cursor-pointer transition-colors ${
                          p === financePeriod
                            ? 'bg-[#ECEAFD] text-[#5250E4] font-semibold'
                            : 'text-[#42465B] hover:bg-[#F5F6FB]'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <div className="text-[27px] font-bold tracking-[-0.025em] text-[#171A2B] tabular-nums leading-tight">
                  ${financeSpent.toLocaleString()}
                </div>
                <div className="text-[12.5px] text-[#787D93] mt-0.5 tabular-nums">
                  of ${financeData.budget.toLocaleString()} budget
                </div>
              </div>
              <FinanceDonut spent={financeSpent} budget={financeData.budget} />
            </div>

            <div className="space-y-2">
              {financeData.categories.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between text-[12.5px]">
                  <span className="flex items-center gap-2 text-[#464B62]">
                    <span
                      style={{ backgroundColor: cat.color }}
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                    />
                    <span>{cat.label}</span>
                  </span>
                  <span className="font-semibold text-[#171A2B] tabular-nums">
                    ${cat.amount.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* AI Recommendations */}
          <section className="nova-card p-4 xl:p-5 flex-1 flex flex-col justify-between">
            <div className="flex items-center gap-2 mb-3.5">
              <Sparkles className="w-[17px] h-[17px] text-[#554EE4]" />
              <h2 className="text-[15px] xl:text-[15.5px] font-bold tracking-[-0.015em] text-[#171A2B]">
                AI Recommendations
              </h2>
            </div>

            <div className="space-y-2.5 flex-1 flex flex-col justify-center">
              {workspace.recommendations.map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => onApplyRecommendation(rec)}
                  className="w-full flex items-center gap-2.5 xl:gap-3 p-2.5 rounded-[14px] bg-[#F8F9FD] hover:bg-[#F1F2FC] transition-colors text-left cursor-pointer group"
                >
                  <div
                    style={{ backgroundColor: rec.tileBg, color: rec.iconColor }}
                    className="w-[34px] h-[34px] xl:w-[36px] xl:h-[36px] rounded-xl flex items-center justify-center shrink-0"
                  >
                    {rec.icon === 'bulb' && <Lightbulb className="w-[16px] h-[16px] xl:w-[17px] xl:h-[17px]" />}
                    {rec.icon === 'card' && <CreditCard className="w-[16px] h-[16px] xl:w-[17px] xl:h-[17px]" />}
                    {rec.icon === 'leaf' && <Leaf className="w-[16px] h-[16px] xl:w-[17px] xl:h-[17px]" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[12px] xl:text-[12.5px] font-semibold text-[#171A2B] leading-snug">
                      {rec.title}
                    </div>
                    <div className="text-[10.5px] xl:text-[11px] text-[#7A7F95] mt-0.5 truncate">
                      {rec.applied ? 'Applied to your workspace' : rec.subtitle}
                    </div>
                  </div>
                  {rec.applied ? (
                    <span className="w-5 h-5 rounded-full bg-[#5CC8B0] text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[#959AB0] group-hover:text-[#5250E4] transition-colors shrink-0" />
                  )}
                </button>
              ))}
            </div>
          </section>

          {/* Wellness */}
          <section className="nova-card p-4 xl:p-5 shrink-0">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <h2 className="text-[15.5px] xl:text-[16px] font-bold tracking-[-0.015em] text-[#171A2B]">
                Wellness
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('wellness')}
                className="text-[12px] font-semibold text-[#5250E4] hover:underline cursor-pointer whitespace-nowrap"
              >
                Details
              </button>
            </div>

            <div className="flex items-center gap-3 xl:gap-4">
              <WellnessScoreRing score={weightedWellness} />

              <div className="flex-1 space-y-2 min-w-0">
                {workspace.wellnessMetrics.map((m) => (
                  <div key={m.id} className="grid grid-cols-[62px_1fr_20px] xl:grid-cols-[68px_1fr_22px] items-center gap-1.5 xl:gap-2">
                    <span className="text-[10.5px] xl:text-[11.5px] font-medium text-[#5A5F75] truncate">{m.label}</span>
                    <div className="h-[5.5px] rounded-full bg-[#ECEEF6] overflow-hidden">
                      <div
                        style={{ width: `${m.value}%`, backgroundColor: m.color }}
                        className="h-full rounded-full transition-all duration-300"
                      />
                    </div>
                    <span className="text-[11px] xl:text-[11.5px] font-semibold text-[#171A2B] tabular-nums text-right">
                      {m.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
