import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_GROUPS,
  DEFAULT_SETTINGS,
  PRIORITY_ORDER,
  STATUS_ORDER,
  type TallyData,
  type TallySettings,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '../types';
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

export function useTallyStore() {
  const [data, setData] = useState<TallyData>(buildInitialData);
  const [isLoaded, setIsLoaded] = useState(false);
  const [dataPath, setDataPath] = useState<string>('Local storage');
  const saveTimerRef = useRef<number | null>(null);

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

  // Debounced persistence
  useEffect(() => {
    if (!isLoaded) return;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      if (window.tallyAPI) {
        void window.tallyAPI.saveData(data);
      } else {
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
        } catch {
          // ignore quota errors
        }
      }
    }, 150);

    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [data, isLoaded]);

  const addTask = useCallback(
    (input: {
      title: string;
      notes?: string;
      date: string;
      reminderTime?: string;
      priority?: TaskPriority;
      group?: string;
      status?: TaskStatus;
    }) => {
      const title = input.title.trim();
      if (!title) return;
      const notes = input.notes?.trim() ?? '';
      const reminderTime = input.reminderTime?.trim() ?? '';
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
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
    }));
  }, []);

  const toggleDone = useCallback((taskId: string) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, status: t.status === 'Done' ? 'Working on it' : 'Done' } : t,
      ),
    }));
  }, []);

  const cycleStatus = useCallback((taskId: string) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const idx = STATUS_ORDER.indexOf(t.status);
        return { ...t, status: STATUS_ORDER[(idx + 1) % STATUS_ORDER.length] };
      }),
    }));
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
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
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
    addGroup,
    deleteGroup,
    updateSettings,
    clearCompleted,
    resetWorkspace,
  };
}
