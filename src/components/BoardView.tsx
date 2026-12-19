import { type FormEvent, type RefObject, useEffect, useMemo, useState } from 'react';
import {
  PRIORITY_CLASSES,
  RECURRENCE_LABELS,
  STATUS_CLASSES,
  type RecurrenceRule,
  type TallySettings,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '../types';
import {
  MONTH_NAMES,
  formatHumanDate,
  formatShortDate,
  formatTime12h,
  isTaskOverdue,
  parseDateKey,
} from '../utils/dates';

export type BoardSortOption =
  | 'date-asc'
  | 'date-desc'
  | 'priority-desc'
  | 'priority-asc'
  | 'status';

interface BoardViewProps {
  tasks: Task[];
  groups: string[];
  settings: TallySettings;
  todayKey: string;
  currentHHMM: string;
  viewYear: number;
  viewMonth: number;
  firstAddInputRef: RefObject<HTMLInputElement>;
  onChangeMonth: (year: number, month: number) => void;
  onJumpToday: () => void;
  onAddTask: (input: {
    title: string;
    notes?: string;
    date: string;
    reminderTime?: string;
    recurrence?: RecurrenceRule;
    priority: TaskPriority;
    group: string;
  }) => void;
  onUpdateTask: (taskId: string, patch: Partial<Omit<Task, 'id'>>) => void;
  onToggleDone: (taskId: string) => void;
  onCycleStatus: (taskId: string) => void;
  onCyclePriority: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onAddGroup: (groupName: string) => void;
  onDeleteGroup: (groupName: string) => void;
  onJumpToDate: (dateKey: string) => void;
}

const FILTER_OPTIONS: Array<{ value: 'ALL' | TaskStatus; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'Working on it', label: 'Working on it' },
  { value: 'Stuck', label: 'Stuck' },
  { value: 'Not started', label: 'Not started' },
  { value: 'Done', label: 'Done' },
];

const SORT_OPTIONS: Array<{ value: BoardSortOption; label: string }> = [
  { value: 'date-asc', label: 'Date (Earliest first)' },
  { value: 'date-desc', label: 'Date (Latest first)' },
  { value: 'priority-desc', label: 'Priority (High → Low)' },
  { value: 'priority-asc', label: 'Priority (Low → High)' },
  { value: 'status', label: 'Status' },
];

const PRIORITY_RANK: Record<TaskPriority, number> = {
  High: 3,
  Medium: 2,
  Low: 1,
};

const STATUS_RANK: Record<TaskStatus, number> = {
  Stuck: 1,
  'Working on it': 2,
  'Not started': 3,
  Done: 4,
};

const GROUP_DOT_PALETTE = [
  'bg-primary',
  'bg-secondary',
  'bg-status-todo',
  'bg-tertiary',
  'bg-status-done',
];

export function BoardView({
  tasks,
  groups,
  settings,
  todayKey,
  currentHHMM,
  viewYear,
  viewMonth,
  firstAddInputRef,
  onChangeMonth,
  onJumpToday,
  onAddTask,
  onUpdateTask,
  onToggleDone,
  onCycleStatus,
  onCyclePriority,
  onDeleteTask,
  onAddGroup,
  onDeleteGroup,
  onJumpToDate,
}: BoardViewProps) {
  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;

  const [scope, setScope] = useState<'month' | 'all'>('month');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TaskStatus>('ALL');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<BoardSortOption>('date-asc');

  // Quick-add note card state
  const [newTitle, setNewTitle] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newDate, setNewDate] = useState(todayKey);
  const [newReminderTime, setNewReminderTime] = useState('');
  const [newRecurrence, setNewRecurrence] = useState<RecurrenceRule>('none');
  const [newPriority, setNewPriority] = useState<TaskPriority>(settings.defaultPriority);
  const [newGroup, setNewGroup] = useState<string>(settings.defaultGroup);
  const [composeError, setComposeError] = useState('');

  // Inline card editing state
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [editingTitleValue, setEditingTitleValue] = useState('');
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [editingNotesValue, setEditingNotesValue] = useState('');

  // New group state
  const [addingGroup, setAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');

  useEffect(() => {
    setNewPriority(settings.defaultPriority);
  }, [settings.defaultPriority]);

  useEffect(() => {
    if (groupFilter !== 'ALL' && groups.includes(groupFilter)) {
      setNewGroup(groupFilter);
    } else if (groups.includes(settings.defaultGroup)) {
      setNewGroup(settings.defaultGroup);
    } else if (groups.length > 0) {
      setNewGroup(groups[0]);
    }
  }, [settings.defaultGroup, groups, groupFilter]);

  // Keep quick-add default date aligned to the viewed month
  useEffect(() => {
    if (todayKey.startsWith(monthPrefix)) {
      setNewDate(todayKey);
    } else {
      setNewDate(`${monthPrefix}01`);
    }
  }, [monthPrefix, todayKey]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) onChangeMonth(viewYear - 1, 11);
    else onChangeMonth(viewYear, viewMonth - 1);
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) onChangeMonth(viewYear + 1, 0);
    else onChangeMonth(viewYear, viewMonth + 1);
  };

  const monthTasks = useMemo(() => {
    const visible = settings.showCompleted ? tasks : tasks.filter((t) => t.status !== 'Done');
    if (scope === 'all') return visible;
    return visible.filter((t) => t.date.startsWith(monthPrefix));
  }, [tasks, settings.showCompleted, scope, monthPrefix]);

  const filteredAndSorted = useMemo(() => {
    let list = monthTasks;
    if (statusFilter !== 'ALL') {
      list = list.filter((t) => t.status === statusFilter);
    }
    if (groupFilter !== 'ALL') {
      list = list.filter((t) => t.group === groupFilter);
    }

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'date-asc':
          return a.date.localeCompare(b.date) || PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
        case 'date-desc':
          return b.date.localeCompare(a.date) || PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
        case 'priority-desc':
          return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] || a.date.localeCompare(b.date);
        case 'priority-asc':
          return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.date.localeCompare(b.date);
        case 'status':
          return STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.date.localeCompare(b.date);
        default:
          return 0;
      }
    });
  }, [monthTasks, statusFilter, groupFilter, sortBy]);

  const doneCount = monthTasks.filter((t) => t.status === 'Done').length;

  const handleQuickAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const rawTitle = newTitle.trim();
    const rawNotes = newNotes.trim();

    if (!rawTitle && !rawNotes) {
      setComposeError('Enter a title or note details first.');
      firstAddInputRef.current?.focus();
      return;
    }

    // Allow pinning a note even if the user only typed in the details box
    let finalTitle = rawTitle;
    let finalNotes = rawNotes;
    if (!finalTitle && finalNotes) {
      const lines = finalNotes.split(/\r?\n/);
      finalTitle = lines[0].slice(0, 80);
      finalNotes = lines.slice(1).join('\n').trim();
    }

    const targetDate = newDate || todayKey;
    const targetGroup = newGroup || groups[0] || 'Personal';

    onAddTask({
      title: finalTitle,
      notes: finalNotes,
      date: targetDate,
      reminderTime: newReminderTime || undefined,
      recurrence: newRecurrence !== 'none' ? newRecurrence : undefined,
      priority: newPriority,
      group: targetGroup,
    });

    // Ensure the newly pinned note is immediately visible on the board
    if (statusFilter !== 'ALL' && statusFilter !== 'Not started') {
      setStatusFilter('ALL');
    }
    if (groupFilter !== 'ALL' && groupFilter !== targetGroup) {
      setGroupFilter('ALL');
    }
    if (scope === 'month' && !targetDate.startsWith(monthPrefix)) {
      const dt = parseDateKey(targetDate);
      onChangeMonth(dt.getFullYear(), dt.getMonth());
    }

    setComposeError('');
    setNewTitle('');
    setNewNotes('');
    setNewReminderTime('');
    setNewRecurrence('none');
  };

  const handleCreateGroup = (e: FormEvent) => {
    e.preventDefault();
    const clean = newGroupName.trim();
    if (!clean) return;
    onAddGroup(clean);
    setNewGroupName('');
    setAddingGroup(false);
  };

  const commitTitleEdit = (taskId: string) => {
    const trimmed = editingTitleValue.trim();
    if (trimmed) onUpdateTask(taskId, { title: trimmed });
    setEditingTitleId(null);
  };

  const commitNotesEdit = (taskId: string) => {
    onUpdateTask(taskId, { notes: editingNotesValue.trim() });
    setEditingNotesId(null);
  };

  const getGroupDot = (groupName: string) => {
    const idx = Math.max(0, groups.indexOf(groupName));
    return GROUP_DOT_PALETTE[idx % GROUP_DOT_PALETTE.length];
  };

  return (
    <section role="tabpanel" aria-label="Monthly Note Board">
      <div className="flex flex-col gap-gutter-xl">
        {/* Top Row: Fixed-Width Month Navigation + Scope & Sort Controls */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md sm:gap-gutter-lg">
          <div className="flex flex-wrap items-center gap-gutter-sm sm:gap-gutter-md">
            <h1 className="font-headline text-headline-md sm:text-headline-lg text-on-surface tabular-nums w-[168px] sm:w-[216px] shrink-0 whitespace-nowrap">
              {scope === 'month' ? `${MONTH_NAMES[viewMonth]} ${viewYear}` : 'All Notes & Tasks'}
            </h1>

            {scope === 'month' && (
              <div className="flex items-center gap-gutter-xs shrink-0">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Previous month"
                  className="inline-flex items-center justify-center w-8 h-8 rounded bg-surface-container-lowest text-on-surface-variant border border-outline-variant hover:bg-surface-container-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    chevron_left
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Next month"
                  className="inline-flex items-center justify-center w-8 h-8 rounded bg-surface-container-lowest text-on-surface-variant border border-outline-variant hover:bg-surface-container-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    chevron_right
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onJumpToday}
                  className="inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-label-md hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change"
                >
                  This month
                </button>
              </div>
            )}

            <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
              {filteredAndSorted.length} {filteredAndSorted.length === 1 ? 'note' : 'notes'} ·{' '}
              {doneCount} of {monthTasks.length} done
            </span>
          </div>

          {/* Sort & Scope Controls */}
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {/* Month vs All Scope */}
            <div className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded bg-surface-container border border-outline-variant">
              <button
                type="button"
                onClick={() => setScope('month')}
                className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change ${
                  scope === 'month'
                    ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Month
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change ${
                  scope === 'all'
                    ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                All
              </button>
            </div>

            {/* Sort By Dropdown */}
            <label className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-surface-container-lowest border border-outline-variant">
              <span
                className="material-symbols-outlined text-[16px] text-on-surface-variant"
                aria-hidden="true"
              >
                sort
              </span>
              <span className="font-label text-label-md text-on-surface-variant">Sort:</span>
              <select
                aria-label="Sort board notes"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as BoardSortOption)}
                className="bg-transparent border-none py-0 pl-0 pr-6 font-label text-label-md text-on-surface focus:ring-0 cursor-pointer"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-surface-container-lowest text-on-surface">
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Filter Bar: Status Tabs + Group Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          {/* Status Filter Tabs */}
          <div className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded bg-surface-container border border-outline-variant">
            {FILTER_OPTIONS.map((opt) => {
              const active = statusFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatusFilter(opt.value)}
                  className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change ${
                    active
                      ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Group Filter Pills */}
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => setGroupFilter('ALL')}
              className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md border transition-colors duration-state-change ease-state-change ${
                groupFilter === 'ALL'
                  ? 'border-primary bg-surface-variant text-primary'
                  : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-on-surface'
              }`}
            >
              All categories
            </button>

            {groups.map((g) => {
              const active = groupFilter === g;
              return (
                <div key={g} className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => setGroupFilter(active ? 'ALL' : g)}
                    className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-md border transition-colors duration-state-change ease-state-change ${
                      active
                        ? 'border-primary bg-surface-variant text-primary'
                        : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${getGroupDot(g)}`} aria-hidden="true" />
                    <span>{g}</span>
                    {groups.length > 1 && active && (
                      <span
                        role="button"
                        tabIndex={0}
                        title={`Remove group "${g}"`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteGroup(g);
                          setGroupFilter('ALL');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.stopPropagation();
                            onDeleteGroup(g);
                            setGroupFilter('ALL');
                          }
                        }}
                        className="ml-0.5 text-on-surface-variant hover:text-error"
                      >
                        ×
                      </span>
                    )}
                  </button>
                </div>
              );
            })}

            {addingGroup ? (
              <form onSubmit={handleCreateGroup} className="inline-flex items-center gap-gutter-xs">
                <input
                  type="text"
                  autoFocus
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setAddingGroup(false);
                      setNewGroupName('');
                    }
                  }}
                  placeholder="Category name..."
                  className="w-32 px-gutter-sm py-gutter-xs rounded-full bg-surface-container-lowest border border-primary font-label text-label-md text-on-surface focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-gutter-sm py-gutter-xs rounded-full bg-primary text-on-primary font-label text-label-sm"
                >
                  Add
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingGroup(true)}
                className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-full border border-dashed border-outline-variant hover:border-primary text-on-surface-variant hover:text-on-surface font-label text-label-md transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  add
                </span>
                <span>Category</span>
              </button>
            )}
          </div>
        </div>

        {/* Quick Compose Note Card */}
        <form
          onSubmit={handleQuickAddSubmit}
          className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm shadow-sm"
        >
          <div className="flex flex-wrap items-center gap-gutter-md">
            <input
              ref={firstAddInputRef}
              type="text"
              value={newTitle}
              onChange={(e) => {
                setNewTitle(e.target.value);
                if (composeError) setComposeError('');
              }}
              placeholder={`Add a note or task for ${MONTH_NAMES[viewMonth]}...`}
              aria-label="New note title"
              className="flex-1 min-w-[220px] bg-transparent border-none p-0 font-title text-title-md text-on-surface placeholder:text-on-surface-variant focus:ring-0 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors duration-state-change ease-state-change shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                add
              </span>
              <span>Pin to board</span>
            </button>
          </div>

          <textarea
            rows={2}
            value={newNotes}
            onChange={(e) => {
              setNewNotes(e.target.value);
              if (composeError) setComposeError('');
            }}
            placeholder="Add details, notes, or context (optional)..."
            aria-label="New note details"
            className="w-full resize-none rounded bg-surface-container-low border border-outline-variant/70 px-gutter-md py-gutter-sm font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          />

          {composeError && (
            <p className="font-label text-label-md text-error" role="alert">
              {composeError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              aria-label="Due date"
              className="px-gutter-sm py-gutter-xs rounded bg-surface-container-low border border-outline-variant font-mono text-mono-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <label
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-surface-container-low border border-outline-variant text-on-surface-variant"
              title="Optional desktop reminder popup time"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                notifications
              </span>
              <input
                type="time"
                value={newReminderTime}
                onChange={(e) => setNewReminderTime(e.target.value)}
                aria-label="Reminder time (optional)"
                className="bg-transparent border-none p-0 font-mono text-mono-sm text-on-surface focus:ring-0"
              />
            </label>
            <label
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-surface-container-low border border-outline-variant text-on-surface-variant"
              title="Repeat schedule"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                repeat
              </span>
              <select
                aria-label="Repeat schedule"
                value={newRecurrence}
                onChange={(e) => setNewRecurrence(e.target.value as RecurrenceRule)}
                className="bg-transparent border-none py-0 pl-0 pr-5 font-label text-label-md text-on-surface focus:ring-0"
              >
                {(Object.keys(RECURRENCE_LABELS) as RecurrenceRule[]).map((rule) => (
                  <option key={rule} value={rule} className="bg-surface-container-lowest text-on-surface">
                    {RECURRENCE_LABELS[rule]}
                  </option>
                ))}
              </select>
            </label>
            <select
              aria-label="Priority"
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
              className="px-gutter-sm py-gutter-xs rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="High">High priority</option>
              <option value="Medium">Medium priority</option>
              <option value="Low">Low priority</option>
            </select>
            <select
              aria-label="Category"
              value={newGroup}
              onChange={(e) => setNewGroup(e.target.value)}
              className="px-gutter-sm py-gutter-xs rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </form>

        {/* Monthly Note Board Grid */}
        {filteredAndSorted.length === 0 ? (
          <div className="rounded-md bg-surface-container-lowest border border-outline-variant p-section text-center flex flex-col items-center gap-gutter-sm">
            <span
              className="material-symbols-outlined text-[32px] text-on-surface-variant"
              aria-hidden="true"
            >
              sticky_note_2
            </span>
            <h2 className="font-title text-title-md text-on-surface">
              No notes on the board for {scope === 'month' ? `${MONTH_NAMES[viewMonth]} ${viewYear}` : 'this filter'}
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant max-w-md">
              Pin a note or task above, or switch months to browse your scheduled items.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-lg items-stretch">
            {filteredAndSorted.map((t) => {
              const isDone = t.status === 'Done';
              const isToday = t.date === todayKey;
              const overdue = isTaskOverdue(t, todayKey, currentHHMM);
              const isEditingTitle = editingTitleId === t.id;
              const isEditingNotes = editingNotesId === t.id;

              return (
                <article
                  key={t.id}
                  className={`rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md shadow-sm transition-colors duration-state-change ease-state-change ${
                    overdue
                      ? 'bg-secondary/5 border border-secondary/60 hover:border-secondary'
                      : 'bg-surface-container-lowest border border-outline-variant hover:border-primary'
                  } ${isDone ? 'opacity-80' : ''}`}
                >
                  {/* Top: Checkbox, Title, Delete */}
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex items-start gap-gutter-sm min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onToggleDone(t.id)}
                          aria-label={isDone ? 'Mark as working on it' : 'Mark as done'}
                          className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors duration-state-change ease-state-change ${
                            isDone
                              ? 'bg-status-done border-status-done text-on-status-done'
                              : 'border-outline text-transparent hover:border-primary'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                            check
                          </span>
                        </button>

                        {isEditingTitle ? (
                          <input
                            type="text"
                            autoFocus
                            value={editingTitleValue}
                            onChange={(e) => setEditingTitleValue(e.target.value)}
                            onBlur={() => commitTitleEdit(t.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitTitleEdit(t.id);
                              if (e.key === 'Escape') setEditingTitleId(null);
                            }}
                            className="flex-1 px-gutter-xs py-0.5 rounded-sm bg-surface-container-low border border-primary font-title text-title-md text-on-surface focus:outline-none"
                          />
                        ) : (
                          <h3
                            onClick={() => {
                              setEditingTitleId(t.id);
                              setEditingTitleValue(t.title);
                            }}
                            title="Click to edit title"
                            className={`font-title text-title-md text-on-surface cursor-text break-words ${
                              isDone ? 'line-through opacity-65' : ''
                            }`}
                          >
                            {t.title}
                          </h3>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onDeleteTask(t.id)}
                        aria-label="Remove note"
                        className="text-on-surface-variant hover:text-error p-gutter-xs rounded-sm transition-colors duration-state-change ease-state-change shrink-0"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    </div>

                    {/* Note Details Body */}
                    <div className="pl-7">
                      {isEditingNotes ? (
                        <textarea
                          rows={3}
                          autoFocus
                          value={editingNotesValue}
                          onChange={(e) => setEditingNotesValue(e.target.value)}
                          onBlur={() => commitNotesEdit(t.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setEditingNotesId(null);
                            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                              commitNotesEdit(t.id);
                            }
                          }}
                          placeholder="Write details or notes..."
                          className="w-full rounded bg-surface-container-low border border-primary p-gutter-sm font-body text-body-sm text-on-surface focus:outline-none"
                        />
                      ) : (
                        <div
                          onClick={() => {
                            setEditingNotesId(t.id);
                            setEditingNotesValue(t.notes ?? '');
                          }}
                          title="Click to edit note details"
                          className={`rounded p-gutter-sm cursor-text transition-colors duration-state-change ease-state-change whitespace-pre-wrap break-words font-body text-body-sm ${
                            t.notes
                              ? 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                              : 'bg-surface-container-low/50 text-on-surface-variant/70 hover:bg-surface-container-low italic'
                          }`}
                        >
                          {t.notes || 'Click to add details or notes...'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Footer Metadata: Status, Priority, Group & Due Date */}
                  <div className="pt-gutter-sm border-t border-outline-variant/70 flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
                      <div className="flex items-center gap-gutter-xs">
                        <button
                          type="button"
                          onClick={() => onCycleStatus(t.id)}
                          title="Click to cycle status"
                          className={`inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-sm font-label text-label-md transition-opacity duration-state-change ease-state-change hover:opacity-90 ${STATUS_CLASSES[t.status]}`}
                        >
                          {t.status}
                        </button>
                        <button
                          type="button"
                          onClick={() => onCyclePriority(t.id)}
                          title="Click to cycle priority"
                          className={`inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-sm font-label text-label-md transition-opacity duration-state-change ease-state-change hover:opacity-90 ${PRIORITY_CLASSES[t.priority]}`}
                        >
                          {t.priority}
                        </button>
                      </div>

                      <div className="flex items-center gap-gutter-xs">
                        {t.recurrence && t.recurrence !== 'none' && (
                          <span
                            className="inline-flex items-center gap-0.5 px-gutter-xs py-0.5 rounded-full bg-surface-variant font-label text-label-sm text-primary"
                            title={`Repeats ${RECURRENCE_LABELS[t.recurrence].toLowerCase()}`}
                          >
                            <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                              repeat
                            </span>
                            <span>{RECURRENCE_LABELS[t.recurrence]}</span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (groups.length <= 1) return;
                            const idx = groups.indexOf(t.group);
                            const next = groups[(idx + 1) % groups.length];
                            onUpdateTask(t.id, { group: next });
                          }}
                          title="Click to switch category"
                          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full bg-surface-container hover:bg-surface-variant font-label text-label-sm text-on-surface-variant hover:text-primary transition-colors duration-state-change ease-state-change"
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${getGroupDot(t.group)}`} aria-hidden="true" />
                          <span>{t.group}</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-gutter-sm">
                      <button
                        type="button"
                        onClick={() => onJumpToDate(t.date)}
                        title="Open this date on the calendar"
                        className={`inline-flex items-center gap-gutter-xs font-mono text-mono-sm tabular-nums hover:underline ${
                          overdue
                            ? 'text-secondary font-medium'
                            : isToday
                              ? 'text-primary font-medium'
                              : 'text-on-surface-variant hover:text-primary'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                          calendar_today
                        </span>
                        <span>
                          {formatHumanDate(t.date)}
                          {overdue ? ' · Overdue' : isToday ? ' · Today' : ''}
                        </span>
                      </button>

                      {t.reminderTime ? (
                        <span className="inline-flex items-center gap-0.5 font-mono text-label-sm text-secondary tabular-nums">
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                            notifications_active
                          </span>
                          <span>{formatTime12h(t.reminderTime)}</span>
                        </span>
                      ) : (
                        <span className="font-mono text-label-sm text-on-surface-variant/70 tabular-nums">
                          {formatShortDate(t.date)}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
