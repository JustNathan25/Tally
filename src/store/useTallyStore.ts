import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_GROUPS,
  DEFAULT_SETTINGS,
  PRIORITY_ORDER,
  STATUS_ORDER,
  type RecurrenceRule,
  type TallyData,
  type TallySettings,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '../types';
import { getNextRecurrenceDate } from '../utils/dates';
import { applyThemeToDocument } from '../utils/theme';

const LOCAL_STORAGE_KEY = 'tally-desktop-data-v1';

function buildInitialData(): TallyData {
  return {
    tasks: [],
    groups: [...DEFAULT_GROUPS],
    settings: { ...DEFAULT_SETTINGS, customColors: { ...DEFAULT_SETTINGS.customColors } },
  };
}

const LEGACY_GROUPS = ['Launch', 'Product', 'Life Admin'];
const LEGACY_GROUP_MAP: Record<string, string> = {
  Launch: 'Work',
  Product: 'Work',
  'Life Admin': 'Personal',
};

function hydrateData(raw: Partial<TallyData> | null): TallyData {
  const fallback = buildInitialData();
  if (!raw || typeof raw !== 'object') return fallback;

  let groups =
    Array.isArray(raw.groups) && raw.groups.length > 0
      ? raw.groups.filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
      : fallback.groups;

  let tasks = Array.isArray(raw.tasks) ? raw.tasks : fallback.tasks;

  // Seamlessly migrate untouched legacy placeholder groups to everyday personal categories
  const isExactLegacy =
    groups.length === LEGACY_GROUPS.length &&
    groups.every((g, i) => g === LEGACY_GROUPS[i]);

  if (isExactLegacy) {
    groups = [...DEFAULT_GROUPS];
    tasks = tasks.map((t) => ({
      ...t,
      group: LEGACY_GROUP_MAP[t.group] ?? t.group,
    }));
  }

  const settings: TallySettings = {
    ...DEFAULT_SETTINGS,
    ...(raw.settings ?? {}),
    customColors: {
      ...DEFAULT_SETTINGS.customColors,
      ...(raw.settings?.customColors ?? {}),
    },
  };

  if (isExactLegacy && LEGACY_GROUP_MAP[settings.defaultGroup]) {
    settings.defaultGroup = 'Personal';
  }

  if (!groups.includes(settings.defaultGroup)) {
    settings.defaultGroup = groups[0] ?? 'Personal';
  }

  return {
    tasks,
    groups,
    settings,
  };
}

function appendNextRecurrenceIfNeeded(tasks: Task[], completedTask: Task): Task[] {
  const rule = completedTask.recurrence;
  if (!rule || rule === 'none') return tasks;

  const nextDate = getNextRecurrenceDate(completedTask.date, rule);
  const alreadyExists = tasks.some(
    (t) =>
      t.title === completedTask.title &&
      t.date === nextDate &&
      t.recurrence === rule &&
      t.status !== 'Done',
  );
  if (alreadyExists) return tasks;

  const nextTask: Task = {
    id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: completedTask.title,
    ...(completedTask.notes ? { notes: completedTask.notes } : {}),
    date: nextDate,
    ...(completedTask.reminderTime ? { reminderTime: completedTask.reminderTime } : {}),
    recurrence: rule,
    status: 'Not started',
    priority: completedTask.priority,
    group: completedTask.group,
  };
  return [...tasks, nextTask];
}

export function useTallyStore() {
  const [data, setData] = useState<TallyData>(buildInitialData);
  const [isLoaded, setIsLoaded] = useState(false);
  const [dataPath, setDataPath] = useState<string>('Local storage');
  const [lastDeleted, setLastDeleted] = useState<{ task: Task; index: number } | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const latestDataRef = useRef<TallyData>(data);
  const isLoadedRef = useRef(isLoaded);
  const lastDeletedRef = useRef(lastDeleted);

  latestDataRef.current = data;
  isLoadedRef.current = isLoaded;
  lastDeletedRef.current = lastDeleted;

  const persistNow = useCallback((snapshot: TallyData) => {
    if (window.tallyAPI) {
      void window.tallyAPI.saveData(snapshot);
    } else {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snapshot));
      } catch {
        // ignore quota errors
      }
    }
  }, []);

  // Hydrate from Electron IPC (Windows AppData) or localStorage fallback
  useEffect(() => {
    let active = true;

    async function init() {
      try {
        if (window.tallyAPI) {
          const [stored, path] = await Promise.all([
            window.tallyAPI.loadData(),
            window.tallyAPI.getDataPath(),
          ]);
          if (!active) return;
          setDataPath(path);
          if (stored) {
            setData(hydrateData(stored));
          }
        } else {
          const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
          if (raw) {
            setData(hydrateData(JSON.parse(raw) as Partial<TallyData>));
          }
        }
      } catch (err) {
        console.error('Failed to hydrate Tally store:', err);
      } finally {
        if (active) setIsLoaded(true);
      }
    }

    void init();
    return () => {
      active = false;
    };
  }, []);

  // Apply theme & custom colors immediately whenever settings change
  useEffect(() => {
    applyThemeToDocument(data.settings.themeMode, data.settings.customColors);
  }, [data.settings.themeMode, data.settings.customColors]);

  // Debounced persistence + immediate flush on window close
  useEffect(() => {
    if (!isLoaded) return;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      persistNow(data);
    }, 150);

    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [data, isLoaded, persistNow]);

  useEffect(() => {
    const flushPendingSave = () => {
      if (!isLoadedRef.current) return;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        persistNow(latestDataRef.current);
      }
    };
    window.addEventListener('beforeunload', flushPendingSave);
    return () => window.removeEventListener('beforeunload', flushPendingSave);
  }, [persistNow]);

  const addTask = useCallback(
    (input: {
      title: string;
      notes?: string;
      date: string;
      reminderTime?: string;
      recurrence?: RecurrenceRule;
      priority?: TaskPriority;
      group?: string;
      status?: TaskStatus;
    }) => {
      const title = input.title.trim();
      if (!title) return;
      const notes = input.notes?.trim() ?? '';
      const reminderTime = input.reminderTime?.trim() ?? '';
      const recurrence = input.recurrence && input.recurrence !== 'none' ? input.recurrence : undefined;
      setData((prev) => ({
        ...prev,
        tasks: [
          ...prev.tasks,
          {
            id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title,
            ...(notes ? { notes } : {}),
            date: input.date,
            ...(reminderTime ? { reminderTime } : {}),
            ...(recurrence ? { recurrence } : {}),
            status: input.status ?? 'Not started',
            priority: input.priority ?? prev.settings.defaultPriority,
            group: input.group ?? prev.settings.defaultGroup,
          },
        ],
      }));
    },
    [],
  );

  const updateTask = useCallback((taskId: string, patch: Partial<Omit<Task, 'id'>>) => {
    setData((prev) => {
      const existing = prev.tasks.find((t) => t.id === taskId);
      if (!existing) return prev;
      const updatedTask: Task = { ...existing, ...patch };
      if (updatedTask.recurrence === 'none') {
        delete updatedTask.recurrence;
      }
      let nextTasks = prev.tasks.map((t) => (t.id === taskId ? updatedTask : t));
      if (existing.status !== 'Done' && updatedTask.status === 'Done') {
        nextTasks = appendNextRecurrenceIfNeeded(nextTasks, updatedTask);
      }
      return { ...prev, tasks: nextTasks };
    });
  }, []);

  const toggleDone = useCallback((taskId: string) => {
    setData((prev) => {
      const existing = prev.tasks.find((t) => t.id === taskId);
      if (!existing) return prev;
      const nextStatus: TaskStatus = existing.status === 'Done' ? 'Working on it' : 'Done';
      const updatedTask: Task = { ...existing, status: nextStatus };
      let nextTasks = prev.tasks.map((t) => (t.id === taskId ? updatedTask : t));
      if (existing.status !== 'Done' && nextStatus === 'Done') {
        nextTasks = appendNextRecurrenceIfNeeded(nextTasks, updatedTask);
      }
      return { ...prev, tasks: nextTasks };
    });
  }, []);

  const cycleStatus = useCallback((taskId: string) => {
    setData((prev) => {
      const existing = prev.tasks.find((t) => t.id === taskId);
      if (!existing) return prev;
      const idx = STATUS_ORDER.indexOf(existing.status);
      const nextStatus = STATUS_ORDER[(idx + 1) % STATUS_ORDER.length];
      const updatedTask: Task = { ...existing, status: nextStatus };
      let nextTasks = prev.tasks.map((t) => (t.id === taskId ? updatedTask : t));
      if (existing.status !== 'Done' && nextStatus === 'Done') {
        nextTasks = appendNextRecurrenceIfNeeded(nextTasks, updatedTask);
      }
      return { ...prev, tasks: nextTasks };
    });
  }, []);

  const cyclePriority = useCallback((taskId: string) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const idx = PRIORITY_ORDER.indexOf(t.priority);
        return { ...t, priority: PRIORITY_ORDER[(idx + 1) % PRIORITY_ORDER.length] };
      }),
    }));
  }, []);

  const deleteTask = useCallback((taskId: string) => {
    const currentTasks = latestDataRef.current.tasks;
    const idx = currentTasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return;
    const removed = currentTasks[idx];
    setLastDeleted({ task: removed, index: idx });
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  }, []);

  const undoDelete = useCallback(() => {
    const current = lastDeletedRef.current;
    if (!current) return;
    setLastDeleted(null);
    setData((prev) => {
      if (prev.tasks.some((t) => t.id === current.task.id)) return prev;
      const nextTasks = [...prev.tasks];
      const insertAt = Math.min(current.index, nextTasks.length);
      nextTasks.splice(insertAt, 0, current.task);
      return {
        ...prev,
        tasks: nextTasks,
      };
    });
  }, []);

  const dismissUndo = useCallback(() => {
    setLastDeleted(null);
  }, []);

  const addGroup = useCallback((groupName: string) => {
    const clean = groupName.trim();
    if (!clean) return;
    setData((prev) => {
      if (prev.groups.some((g) => g.toLowerCase() === clean.toLowerCase())) return prev;
      return {
        ...prev,
        groups: [...prev.groups, clean],
      };
    });
  }, []);

  const deleteGroup = useCallback((groupName: string) => {
    setData((prev) => {
      if (prev.groups.length <= 1) return prev;
      const nextGroups = prev.groups.filter((g) => g !== groupName);
      const fallbackGroup = nextGroups[0];
      return {
        ...prev,
        groups: nextGroups,
        tasks: prev.tasks.map((t) => (t.group === groupName ? { ...t, group: fallbackGroup } : t)),
        settings:
          prev.settings.defaultGroup === groupName
            ? { ...prev.settings, defaultGroup: fallbackGroup }
            : prev.settings,
      };
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<TallySettings>) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
        customColors: patch.customColors
          ? { ...prev.settings.customColors, ...patch.customColors }
          : prev.settings.customColors,
      },
    }));
  }, []);

  const clearCompleted = useCallback(() => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.status !== 'Done'),
    }));
  }, []);

  const resetWorkspace = useCallback(() => {
    setData((prev) => ({
      ...prev,
      groups: [...DEFAULT_GROUPS],
      tasks: [],
      settings: {
        ...prev.settings,
        defaultGroup: 'Personal',
      },
    }));
  }, []);

  return {
    tasks: data.tasks,
    groups: data.groups,
    settings: data.settings,
    isLoaded,
    dataPath,
    addTask,
    updateTask,
    toggleDone,
    cycleStatus,
    cyclePriority,
    deleteTask,
    lastDeleted,
    undoDelete,
    dismissUndo,
    addGroup,
    deleteGroup,
    updateSettings,
    clearCompleted,
    resetWorkspace,
  };
}
