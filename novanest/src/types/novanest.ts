export type NavPage =
  | 'overview'
  | 'planner'
  | 'tasks'
  | 'calendar'
  | 'goals'
  | 'finance'
  | 'wellness'
  | 'documents'
  | 'assistant'
  | 'settings'
  | 'help';

export type FinancePeriod = 'This Month' | 'Last Month' | 'This Quarter';

export interface FocusBlock {
  id: string;
  time: string;
  title: string;
  subtitle: string;
  dotColor: string;
  status: 'active' | 'pending' | 'in-progress' | 'done';
  durationMinutes: number;
  dayOffset: number; // 0 = Mon, Jun 16
}

export interface TaskItem {
  id: string;
  title: string;
  category: 'Work' | 'Personal' | 'Health' | 'Finance';
  priority: 'High' | 'Medium' | 'Low';
  dueDate: string;
  completed: boolean;
}

export interface HabitItem {
  id: string;
  label: string;
  icon: 'workout' | 'read' | 'hydrate' | 'sleep';
  current: number;
  target: number;
  color: string;
  trackColor: string;
  unit: string;
}

export interface GoalItem {
  id: string;
  title: string;
  icon: 'globe' | 'run' | 'coins';
  progress: number;
  dueDate: string;
  color: string;
  tileBg: string;
  iconColor: string;
  category: 'Career' | 'Health' | 'Finance';
  notes?: string;
}

export interface WeeklyFocusDay {
  day: string;
  fullDay: string;
  minutes: number;
}

export interface FinanceCategory {
  id: string;
  label: string;
  amount: number;
  color: string;
}

export interface FinanceDataset {
  budget: number;
  categories: FinanceCategory[];
}

export interface TransactionItem {
  id: string;
  title: string;
  category: string;
  date: string;
  amount: number;
  type: 'expense' | 'income';
}

export interface DocumentItem {
  id: string;
  title: string;
  editedAgo: string;
  type: 'pdf' | 'doc' | 'drive';
  collaborators: string[];
  summary: string;
  content: string;
}

export interface AIRecommendation {
  id: string;
  title: string;
  subtitle: string;
  icon: 'bulb' | 'card' | 'leaf';
  tileBg: string;
  iconColor: string;
  actionType: 'focus-blocks' | 'subscriptions' | 'weekend-reset';
  applied?: boolean;
}

export interface WellnessMetric {
  id: 'energy' | 'mindfulness' | 'sleep' | 'activity';
  label: string;
  value: number;
  color: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string;
  category: 'Focus' | 'Meeting' | 'Personal' | 'Wellness';
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
}

export interface UserProfile {
  firstName: string;
  fullName: string;
  email: string;
  plan: string;
  focusSessionMinutes: number;
}

export interface WorkspaceState {
  profile: UserProfile;
  focusBlocks: FocusBlock[];
  tasks: TaskItem[];
  habits: HabitItem[];
  goals: GoalItem[];
  weeklyFocus: WeeklyFocusDay[];
  selectedWeekDay: string;
  financeByPeriod: Record<FinancePeriod, FinanceDataset>;
  transactions: TransactionItem[];
  documents: DocumentItem[];
  recommendations: AIRecommendation[];
  wellnessMetrics: WellnessMetric[];
  calendarEvents: CalendarEvent[];
  notifications: NotificationItem[];
}
