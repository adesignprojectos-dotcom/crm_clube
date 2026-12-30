import React, { useState } from 'react';
import { X, CheckCircle2, Clock, Target, WalletCards, FileText } from 'lucide-react';
import { DocumentItem, GoalItem, TaskItem } from '../types/novanest';
import { FileTypeIcon } from './Icons';

interface CreateModalProps {
  open: boolean;
  onClose: () => void;
  onAddTask: (title: string, category: TaskItem['category'], priority: TaskItem['priority'], dueDate: string) => void;
  onAddFocusBlock: (title: string, subtitle: string, time: string, dayOffset: number) => void;
  onAddGoal: (title: string, dueDate: string, category: GoalItem['category']) => void;
  onAddTransaction: (title: string, category: string, amount: number) => void;
  onAddDocument: (title: string, type: DocumentItem['type'], summary: string) => void;
}

type Kind = 'task' | 'focus' | 'goal' | 'expense' | 'document';

export function CreateModal({
  open,
  onClose,
  onAddTask,
  onAddFocusBlock,
  onAddGoal,
  onAddTransaction,
  onAddDocument,
}: CreateModalProps) {
  const [kind, setKind] = useState<Kind>('task');
  const [title, setTitle] = useState('');
  const [extra, setExtra] = useState('');
  const [time, setTime] = useState('16:00');
  const [amount, setAmount] = useState('45');
  const [category, setCategory] = useState('Work');

  if (!open) return null;

  const tabs: { id: Kind; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'task', label: 'Task', icon: CheckCircle2 },
    { id: 'focus', label: 'Focus', icon: Clock },
    { id: 'goal', label: 'Goal', icon: Target },
    { id: 'expense', label: 'Expense', icon: WalletCards },
    { id: 'document', label: 'Note', icon: FileText },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (kind === 'task') {
      onAddTask(title.trim(), 'Work', 'Medium', 'Today');
    } else if (kind === 'focus') {
      onAddFocusBlock(title.trim(), extra.trim() || 'Focused session', time, 0);
    } else if (kind === 'goal') {
      onAddGoal(title.trim(), extra.trim() || 'Due Jul 31', 'Career');
    } else if (kind === 'expense') {
      onAddTransaction(title.trim(), category || 'Other', Math.max(1, Number(amount) || 25));
    } else if (kind === 'document') {
      onAddDocument(title.trim(), 'doc', extra.trim() || 'Created inside NovaNest.');
    }

    setTitle('');
    setExtra('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#171A2B]/30 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-[460px] bg-white rounded-3xl border border-[#E6E8F2] shadow-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[18px] font-bold text-[#171A2B]">Create new</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#7A7F95] hover:bg-[#F3F4FA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-5 gap-1.5 p-1 bg-[#F4F5FA] rounded-xl mb-5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = kind === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setKind(t.id);
                  if (t.id === 'expense') setCategory('Living & Groceries');
                }}
                className={`flex flex-col items-center gap-1 py-2 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                  active ? 'bg-white text-[#5250E4] shadow-sm' : 'text-[#6E7387] hover:text-[#171A2B]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-[12.5px] font-medium text-[#5E6379] mb-1">Title</label>
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === 'task'
                  ? 'Draft project brief'
                  : kind === 'focus'
                  ? 'Deep Work'
                  : kind === 'goal'
                  ? 'Read 12 books this year'
                  : kind === 'expense'
                  ? 'Lunch at Bistro'
                  : 'Weekly Reflection'
              }
              className="w-full h-11 px-3.5 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[14px] focus:outline-none focus:ring-2 focus:ring-[#5250E4]/30 focus:bg-white"
            />
          </div>

          {kind === 'focus' && (
            <div className="grid grid-cols-[1fr_120px] gap-3">
              <div>
                <label className="block text-[12.5px] font-medium text-[#5E6379] mb-1">Subtitle</label>
                <input
                  value={extra}
                  onChange={(e) => setExtra(e.target.value)}
                  placeholder="Design review"
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-medium text-[#5E6379] mb-1">Time</label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px] tabular-nums"
                />
              </div>
            </div>
          )}

          {kind === 'goal' && (
            <div>
              <label className="block text-[12.5px] font-medium text-[#5E6379] mb-1">Target date</label>
              <input
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
                placeholder="Due Sep 30"
                className="w-full h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px]"
              />
            </div>
          )}

          {kind === 'expense' && (
            <div className="grid grid-cols-[1fr_120px] gap-3">
              <div>
                <label className="block text-[12.5px] font-medium text-[#5E6379] mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px]"
                >
                  <option value="Housing">Housing</option>
                  <option value="Living & Groceries">Living &amp; Groceries</option>
                  <option value="Subscriptions">Subscriptions</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-[12.5px] font-medium text-[#5E6379] mb-1">Amount ($)</label>
                <input
                  type="number"
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px] tabular-nums"
                />
              </div>
            </div>
          )}

          {kind === 'document' && (
            <div>
              <label className="block text-[12.5px] font-medium text-[#5E6379] mb-1">Summary</label>
              <input
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
                placeholder="Short description of this note"
                className="w-full h-10 px-3 rounded-xl bg-[#F6F7FC] border border-[#E6E8F2] text-[13.5px]"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl text-[13.5px] font-semibold text-[#5E6379] hover:bg-[#F4F5FA] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-[#5250E4] hover:bg-[#4442CC] text-white text-[13.5px] font-semibold cursor-pointer"
            >
              Create
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function DocumentPreviewModal({
  doc,
  onClose,
}: {
  doc: DocumentItem | null;
  onClose: () => void;
}) {
  if (!doc) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#171A2B]/30 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-[540px] bg-white rounded-3xl border border-[#E6E8F2] shadow-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <FileTypeIcon type={doc.type} />
            <div>
              <h2 className="text-[18px] font-bold text-[#171A2B]">{doc.title}</h2>
              <p className="text-[12.5px] text-[#7A7F95]">{doc.editedAgo}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document preview"
            className="p-1.5 rounded-lg text-[#7A7F95] hover:bg-[#F3F4FA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-[13.5px] text-[#555A70] bg-[#F7F8FC] rounded-xl p-3.5">{doc.summary}</p>
        <div className="text-[14px] text-[#2A2E42] whitespace-pre-line leading-relaxed max-h-[300px] overflow-y-auto pr-1">
          {doc.content}
        </div>

        <div className="flex justify-end pt-2 border-t border-[#F0F1F7]">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-xl bg-[#5250E4] hover:bg-[#4442CC] text-white text-[13.5px] font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
