import { type FormEvent, type RefObject, useState } from 'react';
import {
  PRIORITY_CLASSES,
  STATUS_CLASSES,
  type TallySettings,
  type Task,
  type TaskStatus,
} from '../types';
import { MONTH_NAMES, formatShortDate, getTodayKey } from '../utils/dates';

interface BoardViewProps {
  tasks: Task[];
  groups: string[];
  settings: TallySettings;
  firstAddInputRef: RefObject<HTMLInputElement>;
  onAddTask: (input: { title: string; date: string; group: string }) => void;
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
  firstAddInputRef,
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
  const todayKey = getTodayKey();
  const currentMonthName = MONTH_NAMES[new Date().getMonth()];

  const [statusFilter, setStatusFilter] = useState<'ALL' | TaskStatus>('ALL');
  const [groupDrafts, setGroupDrafts] = useState<Record<string, string>>({});
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [addingGroup, setAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');

  const baseTasks = settings.showCompleted
    ? tasks
    : tasks.filter((t) => t.status !== 'Done');

  const filteredTasks =
    statusFilter === 'ALL'
      ? baseTasks
      : baseTasks.filter((t) => t.status === statusFilter);

  const doneTotal = tasks.filter((t) => t.status === 'Done').length;

  const handleGroupAddSubmit = (e: FormEvent, groupName: string) => {
    e.preventDefault();
    const title = (groupDrafts[groupName] ?? '').trim();
    if (!title) return;
    onAddTask({
      title,
      date: todayKey,
      group: groupName,
    });
    setGroupDrafts((prev) => ({ ...prev, [groupName]: '' }));
  };

  const handleCreateGroup = (e: FormEvent) => {
    e.preventDefault();
    const clean = newGroupName.trim();
    if (!clean) return;
    onAddGroup(clean);
    setNewGroupName('');
    setAddingGroup(false);
  };

  const commitInlineEdit = (taskId: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onUpdateTask(taskId, { title: trimmed });
    }
    setEditingTaskId(null);
  };

  return (
    <section role="tabpanel" aria-label="Board view">
      <div className="flex flex-col gap-gutter-xl">
        {/* Board Header, Summary & Status Filter Tabs */}
        <div className="flex flex-wrap items-end justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-on-surface">
              {currentMonthName} Task Board
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
              {filteredTasks.length} {filteredTasks.length === 1 ? 'task' : 'tasks'} shown (
              {doneTotal} of {tasks.length} done) — click any status or priority pill to update
              inline.
            </p>
          </div>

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
        </div>

        {/* Grouped Board Tables */}
        <div className="flex flex-col gap-gutter-xl">
          {groups.map((groupName, gIdx) => {
            const groupTasks = filteredTasks.filter((t) => t.group === groupName);
            const dotClass = GROUP_DOT_PALETTE[gIdx % GROUP_DOT_PALETTE.length];

            return (
              <div key={groupName} className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className={`w-2.5 h-2.5 rounded-full ${dotClass}`} aria-hidden="true" />
                    <h2 className="font-title text-title-md text-on-surface">{groupName}</h2>
                    <span className="inline-flex items-center justify-center px-gutter-sm py-0.5 rounded-full bg-surface-variant text-on-surface-variant font-mono text-mono-sm tabular-nums">
                      {groupTasks.length}
                    </span>
                  </div>

                  {groups.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteGroup(groupName)}
                      title={`Remove group "${groupName}" (tasks move to ${groups.find((g) => g !== groupName)})`}
                      className="text-on-surface-variant hover:text-error font-label text-label-sm inline-flex items-center gap-1 px-gutter-xs py-0.5 rounded-sm transition-colors duration-state-change ease-state-change"
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        delete_outline
                      </span>
                      <span>Remove group</span>
                    </button>
                  )}
                </div>

                <div className="w-full rounded-md bg-surface-container-lowest border border-outline-variant overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-container-low border-b border-outline-variant">
                        <th
                          scope="col"
                          className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant w-2/5"
                        >
                          Task
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                        >
                          Status
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                        >
                          Priority
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                        >
                          Due date
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-lg py-gutter-md text-right font-label text-label-md text-on-surface-variant"
                        >
                          Action
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-outline-variant">
                      {groupTasks.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-gutter-lg py-gutter-lg text-center font-body text-body-sm text-on-surface-variant"
                          >
                            No tasks in {groupName} matching this filter.
                          </td>
                        </tr>
                      ) : (
                        groupTasks.map((t) => {
                          const isDone = t.status === 'Done';
                          const isToday = t.date === todayKey;
                          const isEditing = editingTaskId === t.id;

                          return (
                            <tr
                              key={t.id}
                              className="hover:bg-surface-container-low transition-colors duration-state-change ease-state-change"
                            >
                              <td className="px-gutter-lg py-gutter-md">
                                <div className="flex items-center gap-gutter-sm">
                                  <button
                                    type="button"
                                    onClick={() => onToggleDone(t.id)}
                                    aria-label={isDone ? 'Mark as working on it' : 'Mark as done'}
                                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors duration-state-change ease-state-change ${
                                      isDone
                                        ? 'bg-status-done border-status-done text-on-status-done'
                                        : 'border-outline text-transparent hover:border-primary'
                                    }`}
                                  >
                                    <span
                                      className="material-symbols-outlined text-[14px]"
                                      aria-hidden="true"
                                    >
                                      check
                                    </span>
                                  </button>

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
                                      className="flex-1 px-gutter-xs py-0.5 rounded-sm bg-surface-container-low border border-primary font-body text-body-md text-on-surface focus:outline-none"
                                    />
                                  ) : (
                                    <span
                                      onClick={() => {
                                        setEditingTaskId(t.id);
                                        setEditingTitle(t.title);
                                      }}
                                      title="Click to edit title"
                                      className={`font-body text-body-md text-on-surface cursor-text ${
                                        isDone ? 'line-through opacity-60' : ''
                                      }`}
                                    >
                                      {t.title}
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="px-gutter-lg py-gutter-md">
                                <button
                                  type="button"
                                  onClick={() => onCycleStatus(t.id)}
                                  title="Click to cycle status"
                                  className={`inline-flex items-center justify-center w-32 px-gutter-md py-gutter-xs rounded-sm font-label text-label-md transition-opacity duration-state-change ease-state-change hover:opacity-90 ${STATUS_CLASSES[t.status]}`}
                                >
                                  {t.status}
                                </button>
                              </td>

                              <td className="px-gutter-lg py-gutter-md">
                                <button
                                  type="button"
                                  onClick={() => onCyclePriority(t.id)}
                                  title="Click to cycle priority"
                                  className={`inline-flex items-center justify-center w-20 px-gutter-sm py-gutter-xs rounded-sm font-label text-label-md transition-opacity duration-state-change ease-state-change hover:opacity-90 ${PRIORITY_CLASSES[t.priority]}`}
                                >
                                  {t.priority}
                                </button>
                              </td>

                              <td className="px-gutter-lg py-gutter-md">
                                <button
                                  type="button"
                                  onClick={() => onJumpToDate(t.date)}
                                  title="Jump to this date on the calendar"
                                  className={`inline-flex items-center gap-gutter-xs font-mono text-mono-sm tabular-nums hover:underline ${
                                    isToday ? 'text-primary font-medium' : 'text-on-surface-variant hover:text-primary'
                                  }`}
                                >
                                  <span
                                    className="material-symbols-outlined text-[15px]"
                                    aria-hidden="true"
                                  >
                                    calendar_today
                                  </span>
                                  <span>
                                    {formatShortDate(t.date)}
                                    {isToday ? ' · Today' : ''}
                                  </span>
                                </button>
                              </td>

                              <td className="px-gutter-lg py-gutter-md text-right">
                                <button
                                  type="button"
                                  onClick={() => onDeleteTask(t.id)}
                                  aria-label="Remove task"
                                  className="text-on-surface-variant hover:text-error p-gutter-xs rounded-sm transition-colors duration-state-change ease-state-change"
                                >
                                  <span
                                    className="material-symbols-outlined text-[16px]"
                                    aria-hidden="true"
                                  >
                                    delete
                                  </span>
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}

                      {/* Inline Add Row */}
                      <tr className="bg-surface-container-low/50">
                        <td colSpan={5} className="px-gutter-lg py-gutter-sm">
                          <form
                            onSubmit={(e) => handleGroupAddSubmit(e, groupName)}
                            className="flex items-center gap-gutter-sm"
                          >
                            <span
                              className="material-symbols-outlined text-[16px] text-on-surface-variant"
                              aria-hidden="true"
                            >
                              add
                            </span>
                            <input
                              ref={gIdx === 0 ? firstAddInputRef : undefined}
                              type="text"
                              value={groupDrafts[groupName] ?? ''}
                              onChange={(e) =>
                                setGroupDrafts((prev) => ({
                                  ...prev,
                                  [groupName]: e.target.value,
                                }))
                              }
                              placeholder={`Add task to ${groupName}...`}
                              aria-label={`Add task to ${groupName}`}
                              className="flex-1 bg-transparent border-none p-0 font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:ring-0 focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="px-gutter-sm py-gutter-xs rounded-sm bg-surface-container-lowest border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change"
                            >
                              Add
                            </button>
                          </form>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}

          {/* Create New Group */}
          <div className="pt-gutter-xs">
            {addingGroup ? (
              <form
                onSubmit={handleCreateGroup}
                className="inline-flex items-center gap-gutter-sm p-gutter-sm rounded-md bg-surface-container-lowest border border-outline-variant"
              >
                <input
                  type="text"
                  autoFocus
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="New group name..."
                  className="px-gutter-sm py-gutter-xs rounded bg-surface-container-low border border-outline-variant font-body text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <button
                  type="submit"
                  className="px-gutter-md py-gutter-xs rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
                >
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingGroup(false);
                    setNewGroupName('');
                  }}
                  className="px-gutter-sm py-gutter-xs rounded text-on-surface-variant hover:text-on-surface font-label text-label-md"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingGroup(true)}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-dashed border-outline-variant hover:border-primary text-on-surface-variant hover:text-on-surface font-label text-label-md transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  create_new_folder
                </span>
                <span>Add group</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
