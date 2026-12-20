import { type FormEvent, type RefObject, useEffect, useMemo, useState } from 'react';
import {
  PRIORITY_CLASSES,
  RECURRENCE_LABELS,
  STATUS_CLASSES,
  STATUS_DOT_CLASSES,
  type RecurrenceRule,
  type TallySettings,
  type Task,
  type TaskPriority,
} from '../types';
import {
  MONTH_NAMES,
  formatDateKey,
  formatHumanDate,
  formatShortDate,
  isTaskOverdue,
  parseDateKey,
} from '../utils/dates';

interface CalendarViewProps {
  tasks: Task[];
  groups: string[];
  settings: TallySettings;
  todayKey: string;
  currentHHMM: string;
  viewYear: number;
  viewMonth: number;
  selectedDateKey: string;
  inspectorInputRef: RefObject<HTMLInputElement>;
  onSelectDate: (dateKey: string) => void;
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
}

export function CalendarView({
  tasks,
  groups,
  settings,
  todayKey,
  currentHHMM,
  viewYear,
  viewMonth,
  selectedDateKey,
  inspectorInputRef,
  onSelectDate,
  onChangeMonth,
  onJumpToday,
  onAddTask,
  onUpdateTask,
  onToggleDone,
  onCycleStatus,
  onCyclePriority,
  onDeleteTask,
}: CalendarViewProps) {
  const [newTitle, setNewTitle] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newReminderTime, setNewReminderTime] = useState('');
  const [newRecurrence, setNewRecurrence] = useState<RecurrenceRule>('none');
  const [newPriority, setNewPriority] = useState<TaskPriority>(settings.defaultPriority);
  const [newGroup, setNewGroup] = useState<string>(settings.defaultGroup);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [editingNotes, setEditingNotes] = useState('');

  useEffect(() => {
    setNewPriority(settings.defaultPriority);
  }, [settings.defaultPriority]);

  useEffect(() => {
    if (groups.includes(settings.defaultGroup)) {
      setNewGroup(settings.defaultGroup);
    } else if (groups.length > 0) {
      setNewGroup(groups[0]);
    }
  }, [settings.defaultGroup, groups]);

  const visibleTasks = useMemo(
    () => (settings.showCompleted ? tasks : tasks.filter((t) => t.status !== 'Done')),
    [tasks, settings.showCompleted],
  );

  // Pre-index tasks by date in O(N) so each of the 42 calendar cells does O(1) lookup
  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of visibleTasks) {
      const bucket = map.get(t.date);
      if (bucket) bucket.push(t);
      else map.set(t.date, [t]);
    }
    return map;
  }, [visibleTasks]);

  // Build calendar cells (memoized per month & week start)
  const weekLabels =
    settings.weekStartsOn === 'mon'
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const cells = useMemo(() => {
    const rawFirstDay = new Date(viewYear, viewMonth, 1).getDay();
    const firstDayOffset =
      settings.weekStartsOn === 'mon' ? (rawFirstDay + 6) % 7 : rawFirstDay;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();
    const totalCells = Math.ceil((firstDayOffset + daysInMonth) / 7) * 7;

    const list: Array<{ key: string; day: number; inCurrentMonth: boolean }> = [];
    for (let i = 0; i < totalCells; i++) {
      let cellYear = viewYear;
      let cellMonth = viewMonth;
      let cellDay = 0;
      let inCurrentMonth = true;

      if (i < firstDayOffset) {
        inCurrentMonth = false;
        cellMonth = viewMonth - 1;
        if (cellMonth < 0) {
          cellMonth = 11;
          cellYear--;
        }
        cellDay = daysInPrevMonth - (firstDayOffset - 1 - i);
      } else if (i >= firstDayOffset + daysInMonth) {
        inCurrentMonth = false;
        cellMonth = viewMonth + 1;
        if (cellMonth > 11) {
          cellMonth = 0;
          cellYear++;
        }
        cellDay = i - (firstDayOffset + daysInMonth) + 1;
      } else {
        cellDay = i - firstDayOffset + 1;
      }

      list.push({
        key: formatDateKey(cellYear, cellMonth, cellDay),
        day: cellDay,
        inCurrentMonth,
      });
    }
    return list;
  }, [viewYear, viewMonth, settings.weekStartsOn]);

  const selectedDayTasks = useMemo(
    () => tasksByDate.get(selectedDateKey) ?? [],
    [tasksByDate, selectedDateKey],
  );
  const doneCount = useMemo(
    () => selectedDayTasks.filter((t) => t.status === 'Done').length,
    [selectedDayTasks],
  );

  const overdueTasks = useMemo(
    () =>
      visibleTasks
        .filter((t) => isTaskOverdue(t, todayKey, currentHHMM))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [visibleTasks, todayKey, currentHHMM],
  );

  const upcomingTasks = useMemo(
    () =>
      visibleTasks
        .filter((t) => t.date > todayKey && t.status !== 'Done')
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 4),
    [visibleTasks, todayKey],
  );

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      onChangeMonth(viewYear - 1, 11);
    } else {
      onChangeMonth(viewYear, viewMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      onChangeMonth(viewYear + 1, 0);
    } else {
      onChangeMonth(viewYear, viewMonth + 1);
    }
  };

  const handleQuickAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    onAddTask({
      title: trimmed,
      notes: newNotes.trim(),
      date: selectedDateKey,
      reminderTime: newReminderTime || undefined,
      recurrence: newRecurrence !== 'none' ? newRecurrence : undefined,
      priority: newPriority,
      group: newGroup,
    });
    setNewTitle('');
    setNewNotes('');
    setNewReminderTime('');
    setNewRecurrence('none');
  };

  const handleJumpToDate = (dateKey: string) => {
    const dt = parseDateKey(dateKey);
    onChangeMonth(dt.getFullYear(), dt.getMonth());
    onSelectDate(dateKey);
  };

  const commitInlineEdit = (taskId: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onUpdateTask(taskId, { title: trimmed });
    }
    setEditingTaskId(null);
  };

  return (
    <section role="tabpanel" aria-label="Calendar view">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] xl:grid-cols-[1fr_360px] gap-gutter-lg sm:gap-gutter-xl items-start">
        {/* Left: Month Calendar Grid + Upcoming Strip */}
        <div className="flex flex-col gap-gutter-md sm:gap-gutter-lg min-w-0">
          {/* Calendar Controls & Status Legend */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm sm:gap-gutter-md">
            <div className="flex items-center gap-gutter-sm sm:gap-gutter-md">
              <h1 className="font-headline text-headline-md sm:text-headline-lg text-on-surface tabular-nums w-[168px] sm:w-[216px] shrink-0 whitespace-nowrap">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </h1>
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
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-xs rounded bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-label-md hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change"
                >
                  Today
                </button>
              </div>
            </div>

            {/* Compact Status Legend */}
            <div className="flex flex-wrap items-center gap-gutter-md">
              {(
                [
                  ['Working on it', 'bg-status-working'],
                  ['Done', 'bg-status-done'],
                  ['Stuck', 'bg-status-stuck'],
                  ['Not started', 'bg-status-todo'],
                ] as const
              ).map(([label, dotClass]) => (
                <div key={label} className="flex items-center gap-gutter-xs">
                  <span className={`w-2.5 h-2.5 rounded-full ${dotClass}`} aria-hidden="true" />
                  <span className="font-label text-label-md text-on-surface-variant">{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 7-Column Calendar Grid */}
          <div className="rounded-md bg-surface-container-lowest border border-outline-variant overflow-hidden">
            {/* Weekday Header */}
            <div className="grid grid-cols-7 bg-surface-container-low border-b border-outline-variant">
              {weekLabels.map((day) => (
                <div key={day} className="px-1.5 sm:px-gutter-md py-gutter-sm text-left">
                  <span className="font-label text-label-sm sm:text-label-md text-on-surface-variant">
                    {day}
                  </span>
                </div>
              ))}
            </div>

            {/* Day Cells */}
            <div className="grid grid-cols-7 divide-x divide-y divide-outline-variant">
              {cells.map((cell) => {
                const isToday = cell.key === todayKey;
                const isSelected = cell.key === selectedDateKey;
                const isDropTarget = dragOverDate === cell.key;
                const dayTasks = tasksByDate.get(cell.key) ?? [];
                const shown = dayTasks.slice(0, 2);
                const overflow = dayTasks.length - shown.length;

                const cellBg = isDropTarget
                  ? 'bg-surface-variant ring-2 ring-inset ring-secondary'
                  : isSelected
                    ? 'bg-surface-variant/60 ring-2 ring-inset ring-primary'
                    : cell.inCurrentMonth
                      ? 'bg-surface-container-lowest hover:bg-surface-container-low'
                      : 'bg-surface-container-low/60 hover:bg-surface-container-low';

                return (
                  <div
                    key={cell.key}
                    role="button"
                    tabIndex={0}
                    aria-label={`${formatHumanDate(cell.key)}, ${dayTasks.length} tasks`}
                    aria-pressed={isSelected}
                    onClick={() => onSelectDate(cell.key)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectDate(cell.key);
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverDate(cell.key);
                    }}
                    onDragLeave={(e) => {
                      if (
                        !e.currentTarget.contains(e.relatedTarget as Node | null) &&
                        dragOverDate === cell.key
                      ) {
                        setDragOverDate(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverDate(null);
                      const taskId = e.dataTransfer.getData('application/x-tally-task-id');
                      if (taskId) {
                        onUpdateTask(taskId, { date: cell.key });
                        onSelectDate(cell.key);
                      }
                    }}
                    className={`min-h-[72px] sm:min-h-[96px] xl:min-h-[116px] p-1 sm:p-gutter-sm flex flex-col items-stretch justify-start gap-gutter-xs text-left cursor-pointer transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${cellBg}`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 font-mono text-mono-sm tabular-nums ${isToday
                            ? 'rounded-full bg-primary text-on-primary'
                            : cell.inCurrentMonth
                              ? 'text-on-surface'
                              : 'text-on-surface-variant/70'
                          }`}
                      >
                        {cell.day}
                      </span>
                      {dayTasks.length > 0 && (
                        <span className="font-mono text-label-sm sm:text-mono-sm text-on-surface-variant tabular-nums">
                          {dayTasks.length}
                        </span>
                      )}
                    </div>

                    {/* Compact status dots on narrow mini-tab (<640px) */}
                    {dayTasks.length > 0 && (
                      <div className="flex sm:hidden flex-wrap items-center gap-1 mt-auto pt-1 px-0.5">
                        {dayTasks.slice(0, 4).map((t) => {
                          const overdue = isTaskOverdue(t, todayKey, currentHHMM);
                          return (
                            <span
                              key={t.id}
                              className={`w-2 h-2 rounded-full ${
                                overdue ? 'bg-secondary' : STATUS_DOT_CLASSES[t.status]
                              }`}
                              aria-hidden="true"
                            />
                          );
                        })}
                        {dayTasks.length > 4 && (
                          <span className="font-mono text-[10px] text-on-surface-variant leading-none">
                            +{dayTasks.length - 4}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Full task title pills on sm+ screens */}
                    <div className="hidden sm:flex flex-col gap-gutter-xs w-full mt-gutter-xs">
                      {shown.map((t) => {
                        const overdue = isTaskOverdue(t, todayKey, currentHHMM);
                        return (
                          <div
                            key={t.id}
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation();
                              e.dataTransfer.setData('application/x-tally-task-id', t.id);
                              e.dataTransfer.setData('text/plain', t.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            title={
                              overdue
                                ? 'Overdue — drag to another day to reschedule'
                                : 'Drag to another day to reschedule'
                            }
                            className={`flex items-center gap-gutter-xs px-gutter-xs py-0.5 rounded-sm text-left w-full overflow-hidden cursor-grab active:cursor-grabbing ${overdue
                                ? 'bg-secondary/15 border border-secondary/35'
                                : 'bg-surface-container'
                              }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${overdue ? 'bg-secondary' : STATUS_DOT_CLASSES[t.status]
                                }`}
                              aria-hidden="true"
                            />
                            <span
                              className={`font-label text-label-md truncate ${t.status === 'Done'
                                  ? 'text-on-surface line-through opacity-65'
                                  : overdue
                                    ? 'text-secondary font-medium'
                                    : 'text-on-surface'
                                }`}
                            >
                              {t.title}
                            </span>
                          </div>
                        );
                      })}
                      {overflow > 0 && (
                        <span className="font-label text-label-md text-on-surface-variant px-gutter-xs">
                          +{overflow} more
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Upcoming Tasks Strip (70% opacity below calendar) */}
          {settings.showUpcoming && (
            <section
              aria-label="Upcoming tasks"
              className="rounded-md bg-surface-container-lowest/70 hover:bg-surface-container-lowest border border-outline-variant/70 p-gutter-lg transition-colors duration-state-change ease-state-change flex flex-col gap-gutter-md"
            >
              <div className="flex items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-sm">
                  <span
                    className="material-symbols-outlined text-[18px] text-on-surface"
                    aria-hidden="true"
                  >
                    upcoming
                  </span>
                  <h2 className="font-title text-title-md text-on-surface">Upcoming Tasks</h2>
                  {overdueTasks.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleJumpToDate(overdueTasks[0].date)}
                      title="Jump to earliest overdue task"
                      className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-secondary/15 text-secondary font-label text-label-sm hover:bg-secondary/25 transition-colors duration-state-change ease-state-change tabular-nums"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-secondary" aria-hidden="true" />
                      <span>{overdueTasks.length} overdue</span>
                    </button>
                  )}
                </div>
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  {upcomingTasks.length === 0
                    ? 'All caught up'
                    : `Next ${upcomingTasks.length} scheduled`}
                </span>
              </div>

              {upcomingTasks.length === 0 ? (
                <p className="font-body text-body-sm text-on-surface-variant">
                  No upcoming tasks scheduled after today.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
                  {upcomingTasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleJumpToDate(t.date)}
                      className="p-gutter-md rounded bg-surface-container-low border border-outline-variant hover:border-primary text-left flex flex-col justify-between gap-gutter-sm transition-colors duration-state-change ease-state-change"
                    >
                      <div className="flex items-center justify-between gap-gutter-xs w-full">
                        <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                          {formatShortDate(t.date)}
                        </span>
                        <span
                          className={`inline-flex items-center px-gutter-xs py-0.5 rounded-sm font-label text-label-md ${PRIORITY_CLASSES[t.priority]}`}
                        >
                          {t.priority}
                        </span>
                      </div>
                      <div className="flex items-center gap-gutter-xs min-w-0 w-full">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT_CLASSES[t.status]}`}
                          aria-hidden="true"
                        />
                        <span className="font-label text-label-md text-on-surface truncate">
                          {t.title}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right: Elevated Day Task Inspector Panel */}
        <aside
          aria-label="Selected day tasks"
          className="lg:sticky lg:top-20 rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg sm:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg"
        >
          {/* Day Header */}
          <header className="flex flex-col gap-gutter-sm pb-gutter-md border-b border-outline-variant">
            <div className="flex items-start justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center gap-gutter-sm">
                  <h2 className="font-headline text-headline-md text-on-surface tabular-nums">
                    {formatHumanDate(selectedDateKey)}
                  </h2>
                  {selectedDateKey === todayKey && (
                    <span className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-full bg-surface-variant text-primary font-label text-label-md">
                      Today
                    </span>
                  )}
                </div>
                <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  {selectedDayTasks.length === 0
                    ? 'No tasks scheduled'
                    : `${doneCount} of ${selectedDayTasks.length} ${selectedDayTasks.length === 1 ? 'task' : 'tasks'} done`}
                </p>
              </div>

              <span
                role="status"
                className="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full bg-surface-variant text-on-surface-variant font-mono text-mono-sm tabular-nums"
              >
                {selectedDayTasks.length}
              </span>
            </div>

            {selectedDayTasks.length > 0 && (
              <div
                className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden"
                role="progressbar"
                aria-label="Selected day completion progress"
                aria-valuenow={doneCount}
                aria-valuemin={0}
                aria-valuemax={selectedDayTasks.length}
              >
                <div
                  className="h-full rounded-full bg-status-done transition-all duration-300 ease-out"
                  style={{ width: `${Math.round((doneCount / selectedDayTasks.length) * 100)}%` }}
                />
              </div>
            )}
          </header>

          {/* Day Task Cards */}
          <div className="flex flex-col gap-gutter-md max-h-[460px] overflow-y-auto pr-0.5">
            {selectedDayTasks.length === 0 ? (
              <div className="rounded bg-surface-container-low border border-outline-variant p-gutter-lg text-center flex flex-col items-center gap-gutter-xs">
                <span
                  className="material-symbols-outlined text-[24px] text-on-surface-variant"
                  aria-hidden="true"
                >
                  event_available
                </span>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Nothing scheduled for {formatShortDate(selectedDateKey)}. Add a task below.
                </p>
              </div>
            ) : (
              selectedDayTasks.map((t) => {
                const isDone = t.status === 'Done';
                const isEditing = editingTaskId === t.id;
                const overdue = isTaskOverdue(t, todayKey, currentHHMM);

                return (
                  <article
                    key={t.id}
                    draggable={!isEditing}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/x-tally-task-id', t.id);
                      e.dataTransfer.setData('text/plain', t.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    className={`rounded p-gutter-md transition-colors duration-state-change ease-state-change flex flex-col gap-gutter-sm ${overdue
                        ? 'bg-secondary/5 border border-secondary/60 hover:border-secondary'
                        : 'bg-surface-container-lowest border border-outline-variant hover:border-primary'
                      }`}
                  >
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex items-start gap-gutter-sm min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onToggleDone(t.id)}
                          aria-label={isDone ? 'Mark as working on it' : 'Mark as done'}
                          className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors duration-state-change ease-state-change ${isDone
                              ? 'bg-status-done border-status-done text-on-status-done'
                              : 'border-outline text-transparent hover:border-primary'
                            }`}
                        >
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                            check
                          </span>
                        </button>

                        <div className="flex flex-col gap-gutter-xs min-w-0 flex-1">
                          {isEditing ? (
                            <input
                              type="text"
                              autoFocus
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onBlur={() => commitInlineEdit(t.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitInlineEdit(t.id);
                                if (e.key === 'Escape') setEditingTaskId(null);
                              }}
                              className="w-full px-gutter-xs py-0.5 rounded-sm bg-surface-container-low border border-primary font-label text-label-lg text-on-surface focus:outline-none"
                            />
                          ) : (
                            <h3
                              onClick={() => {
                                setEditingTaskId(t.id);
                                setEditingTitle(t.title);
                              }}
                              title="Click to edit title"
                              className={`font-label text-label-lg text-on-surface cursor-text break-words ${isDone ? 'line-through opacity-60' : ''
                                }`}
                            >
                              {t.title}
                            </h3>
                          )}
                          <div className="flex items-center gap-gutter-sm flex-wrap">
                            <button
                              type="button"
                              onClick={() => {
                                if (groups.length <= 1) return;
                                const idx = groups.indexOf(t.group);
                                const next = groups[(idx + 1) % groups.length];
                                onUpdateTask(t.id, { group: next });
                              }}
                              title="Click to switch category"
                              className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-surface-container hover:bg-surface-variant font-label text-label-sm text-on-surface-variant hover:text-primary transition-colors duration-state-change ease-state-change"
                            >
                              {t.group}
                            </button>
                            {overdue && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-sm bg-secondary/15 text-secondary font-label text-label-sm">
                                Overdue
                              </span>
                            )}
                            {t.recurrence && t.recurrence !== 'none' && (
                              <span
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-sm bg-surface-variant text-primary font-label text-label-sm"
                                title={`Repeats ${RECURRENCE_LABELS[t.recurrence].toLowerCase()}`}
                              >
                                <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                                  repeat
                                </span>
                                <span>{RECURRENCE_LABELS[t.recurrence]}</span>
                              </span>
                            )}
                            <input
                              type="date"
                              value={t.date}
                              aria-label="Reschedule due date"
                              onChange={(e) => {
                                if (e.target.value) {
                                  onUpdateTask(t.id, { date: e.target.value });
                                }
                              }}
                              className="bg-transparent border-none p-0 font-mono text-label-sm text-on-surface-variant hover:text-primary focus:ring-0 cursor-pointer"
                            />
                            <label
                              className="inline-flex items-center gap-0.5 text-on-surface-variant hover:text-primary cursor-pointer"
                              title="Set reminder time"
                            >
                              <span
                                className="material-symbols-outlined text-[13px]"
                                aria-hidden="true"
                              >
                                notifications
                              </span>
                              <input
                                type="time"
                                value={t.reminderTime ?? ''}
                                aria-label="Reminder time"
                                onChange={(e) =>
                                  onUpdateTask(t.id, {
                                    reminderTime: e.target.value || undefined,
                                  })
                                }
                                className="bg-transparent border-none p-0 font-mono text-label-sm text-on-surface-variant focus:ring-0 cursor-pointer w-[74px]"
                              />
                            </label>
                          </div>

                          {editingNotesId === t.id ? (
                            <textarea
                              rows={2}
                              autoFocus
                              value={editingNotes}
                              onChange={(e) => setEditingNotes(e.target.value)}
                              onBlur={() => {
                                onUpdateTask(t.id, { notes: editingNotes.trim() });
                                setEditingNotesId(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') setEditingNotesId(null);
                              }}
                              placeholder="Add details..."
                              className="w-full mt-1 px-gutter-xs py-1 rounded-sm bg-surface-container-low border border-primary font-body text-body-sm text-on-surface focus:outline-none"
                            />
                          ) : (
                            <p
                              onClick={() => {
                                setEditingNotesId(t.id);
                                setEditingNotes(t.notes ?? '');
                              }}
                              title="Click to edit note details"
                              className={`mt-0.5 font-body text-body-sm cursor-text break-words whitespace-pre-wrap ${t.notes
                                  ? 'text-on-surface-variant'
                                  : 'text-on-surface-variant/60 italic text-label-sm'
                                }`}
                            >
                              {t.notes || '+ Add note details'}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onDeleteTask(t.id)}
                        aria-label="Remove task"
                        className="text-on-surface-variant hover:text-error p-gutter-xs rounded-sm transition-colors duration-state-change ease-state-change shrink-0"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          close
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs">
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
                  </article>
                );
              })
            )}
          </div>

          {/* Fast Inline Add Form */}
          <form
            onSubmit={handleQuickAddSubmit}
            className="pt-gutter-md border-t border-outline-variant flex flex-col gap-gutter-sm"
          >
            <label
              htmlFor="inspector-new-title"
              className="font-label text-label-md text-on-surface-variant"
            >
              Quick add to this day
            </label>
            <input
              ref={inspectorInputRef}
              id="inspector-new-title"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
              placeholder={`Add task for ${formatShortDate(selectedDateKey)}...`}
              className="w-full px-gutter-md py-gutter-sm rounded bg-surface-container-low border border-outline-variant font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent focus:bg-surface-container-lowest transition-colors duration-state-change ease-state-change"
            />
            <textarea
              rows={2}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Optional note details..."
              aria-label="Optional note details"
              className="w-full resize-none px-gutter-md py-gutter-xs rounded bg-surface-container-low border border-outline-variant font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent focus:bg-surface-container-lowest transition-colors duration-state-change ease-state-change"
            />
            <div className="flex items-center gap-gutter-sm flex-wrap">
              <label className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-surface-container-low border border-outline-variant text-on-surface-variant">
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  notifications
                </span>
                <input
                  type="time"
                  value={newReminderTime}
                  onChange={(e) => setNewReminderTime(e.target.value)}
                  aria-label="Reminder time (optional)"
                  title="Optional reminder popup time"
                  className="bg-transparent border-none p-0 font-mono text-mono-sm text-on-surface focus:ring-0"
                />
              </label>
              <label className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-surface-container-low border border-outline-variant text-on-surface-variant">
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
            </div>
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <select
                  aria-label="Priority"
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                  className="px-gutter-sm py-gutter-xs rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Low">Low</option>
                </select>
                <select
                  aria-label="Category"
                  value={newGroup}
                  onChange={(e) => setNewGroup(e.target.value)}
                  className="px-gutter-sm py-gutter-xs rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary max-w-[130px]"
                >
                  {groups.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change shrink-0"
              >
                Add
              </button>
            </div>
          </form>
        </aside>
      </div>
    </section>
  );
}
