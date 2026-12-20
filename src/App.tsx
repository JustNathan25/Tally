import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ActiveView, UpdateState } from './types';
import { useTallyStore } from './store/useTallyStore';
import {
  dateToKey,
  formatTime12h,
  getCurrentTimeHHMM,
  getTodayKey,
  parseDateKey,
} from './utils/dates';
import { TopBar } from './components/TopBar';
import { LeftHoverSidebar } from './components/LeftHoverSidebar';
import { CalendarView } from './components/CalendarView';
import { UndoToast } from './components/UndoToast';

const WelcomeScreen = lazy(() =>
  import('./components/WelcomeScreen').then((m) => ({ default: m.WelcomeScreen })),
);
const BoardView = lazy(() =>
  import('./components/BoardView').then((m) => ({ default: m.BoardView })),
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView })),
);

export function App() {
  const {
    tasks,
    groups,
    settings,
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
  } = useTallyStore();

  const now = new Date();
  const [activeView, setActiveView] = useState<ActiveView>('welcome');
  const [initializedRoute, setInitializedRoute] = useState(false);
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(getTodayKey());
  const [searchQuery, setSearchQuery] = useState('');
  const [appVersion, setAppVersion] = useState('dev');
  const [updateState, setUpdateState] = useState<UpdateState>({ status: 'idle' });
  const [liveNow, setLiveNow] = useState(() => ({
    todayKey: getTodayKey(),
    currentHHMM: getCurrentTimeHHMM(),
  }));
  const [showZoomHud, setShowZoomHud] = useState(false);
  const zoomHudTimerRef = useRef<number | null>(null);
  const zoomLevel = typeof settings.zoomLevel === 'number' ? settings.zoomLevel : 1;
  const zoomLevelRef = useRef(zoomLevel);
  zoomLevelRef.current = zoomLevel;

  const setZoom = useCallback(
    (next: number) => {
      const clamped = Math.round(Math.max(0.7, Math.min(1.5, next)) * 10) / 10;
      zoomLevelRef.current = clamped;
      updateSettings({ zoomLevel: clamped });
      setShowZoomHud(true);
      if (zoomHudTimerRef.current !== null) {
        window.clearTimeout(zoomHudTimerRef.current);
      }
      zoomHudTimerRef.current = window.setTimeout(() => {
        setShowZoomHud(false);
      }, 2400);
    },
    [updateSettings],
  );

  // Sync saved zoom factor to Electron webContents
  useEffect(() => {
    if (!isLoaded) return;
    if (window.tallyAPI) {
      void window.tallyAPI.setZoomFactor(zoomLevel);
    }
  }, [isLoaded, zoomLevel]);

  // Ctrl + Mouse Wheel zoom in/out (native Chromium zoom keeps layout 100% responsive)
  useEffect(() => {
    const handleWheelZoom = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      if (e.deltaY === 0) return;
      const step = e.deltaY < 0 ? 0.1 : -0.1;
      setZoom(zoomLevelRef.current + step);
    };
    window.addEventListener('wheel', handleWheelZoom, { passive: false });
    return () => window.removeEventListener('wheel', handleWheelZoom);
  }, [setZoom]);

  useEffect(() => {
    return () => {
      if (zoomHudTimerRef.current !== null) {
        window.clearTimeout(zoomHudTimerRef.current);
      }
    };
  }, []);

  // Keep todayKey & currentHHMM fresh every 30s so overdue badges & Today markers stay live
  useEffect(() => {
    const tick = () => {
      const nextToday = getTodayKey();
      const nextHHMM = getCurrentTimeHHMM();
      setLiveNow((prev) =>
        prev.todayKey === nextToday && prev.currentHHMM === nextHHMM
          ? prev
          : { todayKey: nextToday, currentHHMM: nextHHMM },
      );
    };
    const timer = window.setInterval(tick, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const inspectorInputRef = useRef<HTMLInputElement | null>(null);
  const firstBoardAddInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const notifiedKeysRef = useRef<Set<string>>(new Set());
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;

  // Subscribe to Electron auto-updater, startup toggle & reminder popup action events
  useEffect(() => {
    if (!window.tallyAPI) return;
    void window.tallyAPI.getAppVersion().then((v) => setAppVersion(v));
    const unsubUpdate = window.tallyAPI.onUpdateStatus((state) => {
      setUpdateState(state);
    });
    const unsubStartup = window.tallyAPI.onStartupChanged((enabled) => {
      updateSettings({ launchAtStartup: enabled });
    });
    const unsubReminder = window.tallyAPI.onReminderAction((payload) => {
      if (payload.action === 'done' && payload.taskId) {
        updateTask(payload.taskId, { status: 'Done' });
      } else if (payload.action === 'snooze' && payload.taskId) {
        const snoozed = new Date(Date.now() + 10 * 60_000);
        const snoozedHHMM = `${String(snoozed.getHours()).padStart(2, '0')}:${String(snoozed.getMinutes()).padStart(2, '0')}`;
        updateTask(payload.taskId, {
          date: dateToKey(snoozed),
          reminderTime: snoozedHHMM,
        });
      } else if (payload.action === 'open' && payload.date) {
        const dt = parseDateKey(payload.date);
        setViewYear(dt.getFullYear());
        setViewMonth(dt.getMonth());
        setSelectedDateKey(payload.date);
        setActiveView('calendar');
      }
    });
    return () => {
      unsubUpdate();
      unsubStartup();
      unsubReminder();
    };
  }, [updateTask, updateSettings]);

  // Background reminder & missed same-day catch-up loop (every 15 seconds)
  useEffect(() => {
    if (!isLoaded || !settings.remindersEnabled || !window.tallyAPI) return;

    const checkDueReminders = () => {
      const today = getTodayKey();
      const currentHHMM = getCurrentTimeHHMM();

      // Prune stale notification keys from previous days so Set never grows unbounded
      for (const key of notifiedKeysRef.current) {
        if (!key.includes(`@${today}@`)) {
          notifiedKeysRef.current.delete(key);
        }
      }

      // Catch up on missed same-day reminders (<= currentHHMM) as well as exact-minute reminders
      const dueTasks = tasksRef.current
        .filter(
          (task) =>
            task.status !== 'Done' &&
            Boolean(task.reminderTime) &&
            task.date === today &&
            (task.reminderTime as string) <= currentHHMM,
        )
        .sort((a, b) => (a.reminderTime ?? '').localeCompare(b.reminderTime ?? ''));

      for (const task of dueTasks) {
        const reminderTime = task.reminderTime as string;
        const key = `${task.id}@${task.date}@${reminderTime}`;
        if (notifiedKeysRef.current.has(key)) continue;
        notifiedKeysRef.current.add(key);

        const isMissed = reminderTime < currentHHMM;
        void window.tallyAPI?.showReminderPopup({
          taskId: task.id,
          title: task.title,
          body: task.notes,
          meta: `${task.group} · ${isMissed ? 'Missed' : task.priority} · ${formatTime12h(reminderTime)}`,
          date: task.date,
        });
      }
    };

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 15000);
    return () => window.clearInterval(timer);
  }, [isLoaded, settings.remindersEnabled]);

  // Auto-dismiss Undo Delete toast after 4 seconds & wire Ctrl+Z shortcut
  useEffect(() => {
    if (!lastDeleted) return;

    const timer = window.setTimeout(() => {
      dismissUndo();
    }, 4000);

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        const target = e.target as HTMLElement | null;
        const isTyping =
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.isContentEditable);
        if (isTyping) return;
        e.preventDefault();
        undoDelete();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [lastDeleted, undoDelete, dismissUndo]);

  // Global desktop keyboard shortcuts (Ctrl+0/+/-, Ctrl+K, N, 1/2/3, T)
  useEffect(() => {
    const handleGlobalShortcuts = (e: KeyboardEvent) => {
      // Ctrl+0 / Ctrl++ / Ctrl+-: zoom reset / in / out (works on all views including Welcome)
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (e.key === '0') {
          e.preventDefault();
          setZoom(1);
          return;
        }
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          setZoom(zoomLevelRef.current + 0.1);
          return;
        }
        if (e.key === '-') {
          e.preventDefault();
          setZoom(zoomLevelRef.current - 0.1);
          return;
        }
      }

      if (activeView === 'welcome') return;

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      // Ctrl+K / Cmd+K: focus global search
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (activeView === 'settings') {
          setActiveView('calendar');
          window.setTimeout(() => {
            searchInputRef.current?.focus();
            searchInputRef.current?.select();
          }, 30);
        } else {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }
        return;
      }

      // Single-key shortcuts only when not typing and no modifier keys held
      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === '1') {
        e.preventDefault();
        setActiveView('calendar');
      } else if (key === '2') {
        e.preventDefault();
        setActiveView('board');
      } else if (key === '3') {
        e.preventDefault();
        setActiveView('settings');
      } else if (key === 't') {
        e.preventDefault();
        const today = new Date();
        setViewYear(today.getFullYear());
        setViewMonth(today.getMonth());
        setSelectedDateKey(getTodayKey());
        if (activeView === 'settings') setActiveView('calendar');
      } else if (key === 'n') {
        e.preventDefault();
        if (activeView === 'board') {
          firstBoardAddInputRef.current?.focus();
        } else {
          setActiveView('calendar');
          window.setTimeout(() => {
            inspectorInputRef.current?.focus();
          }, 30);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalShortcuts);
    return () => window.removeEventListener('keydown', handleGlobalShortcuts);
  }, [activeView, setZoom]);

  // Route to Calendar automatically on subsequent launches once loaded
  useEffect(() => {
    if (isLoaded && !initializedRoute) {
      setActiveView(settings.hasSeenWelcome ? 'calendar' : 'welcome');
      setInitializedRoute(true);
    }
  }, [isLoaded, initializedRoute, settings.hasSeenWelcome]);

  const searchedTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.notes ?? '').toLowerCase().includes(q) ||
        t.group.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q) ||
        t.priority.toLowerCase().includes(q),
    );
  }, [tasks, searchQuery]);

  const handleJumpToday = () => {
    const today = new Date();
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDateKey(getTodayKey());
  };

  const handleJumpToDateFromBoard = (dateKey: string) => {
    const dt = parseDateKey(dateKey);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
    setSelectedDateKey(dateKey);
    setActiveView('calendar');
  };

  const handleQuickAdd = () => {
    if (activeView === 'board') {
      firstBoardAddInputRef.current?.focus();
      return;
    }
    setActiveView('calendar');
    window.setTimeout(() => {
      inspectorInputRef.current?.focus();
    }, 30);
  };

  if (!isLoaded) {
    return <div className="min-h-screen bg-background" />;
  }

  if (activeView === 'welcome') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-background" />}>
        <WelcomeScreen
          themeMode={settings.themeMode}
          onToggleTheme={() =>
            updateSettings({ themeMode: settings.themeMode === 'dark' ? 'light' : 'dark' })
          }
          onEnterWorkspace={() => {
            updateSettings({ hasSeenWelcome: true });
            setActiveView('calendar');
          }}
        />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      <TopBar
        activeView={activeView}
        searchQuery={searchQuery}
        updateState={updateState}
        zoomLevel={zoomLevel}
        searchInputRef={searchInputRef}
        onSearchChange={setSearchQuery}
        onSwitchView={setActiveView}
        onQuickAdd={handleQuickAdd}
        onResetZoom={() => setZoom(1)}
      />

      <div className="flex-1 flex min-h-0 relative">
        <LeftHoverSidebar
          activeView={activeView}
          settings={settings}
          onUpdateSettings={updateSettings}
          onSwitchView={setActiveView}
        />

        <main className="flex-1 min-w-0 px-gutter-lg sm:px-page-margin py-gutter-lg sm:py-gutter-xl">
          <div className="max-w-[1440px] mx-auto">
            {searchQuery.trim().length > 0 && activeView !== 'settings' && (
              <div
                role="status"
                aria-live="polite"
                className="mb-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-xs rounded bg-surface-container border border-outline-variant"
              >
                <div className="flex items-center gap-gutter-xs min-w-0">
                  <span
                    className="material-symbols-outlined text-[16px] text-primary shrink-0"
                    aria-hidden="true"
                  >
                    filter_alt
                  </span>
                  <span className="font-body text-body-sm text-on-surface truncate">
                    Showing{' '}
                    <strong className="font-label tabular-nums">{searchedTasks.length}</strong>{' '}
                    {searchedTasks.length === 1 ? 'match' : 'matches'} for “{searchQuery.trim()}”
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-sm bg-surface-container-lowest border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface transition-colors duration-state-change ease-state-change shrink-0"
                >
                  <span>Clear filter</span>
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            )}

            {activeView === 'calendar' && (
              <CalendarView
                tasks={searchedTasks}
                groups={groups}
                settings={settings}
                todayKey={liveNow.todayKey}
                currentHHMM={liveNow.currentHHMM}
                viewYear={viewYear}
                viewMonth={viewMonth}
                selectedDateKey={selectedDateKey}
                inspectorInputRef={inspectorInputRef}
                onSelectDate={setSelectedDateKey}
                onChangeMonth={(y, m) => {
                  setViewYear(y);
                  setViewMonth(m);
                }}
                onJumpToday={handleJumpToday}
                onAddTask={addTask}
                onUpdateTask={updateTask}
                onToggleDone={toggleDone}
                onCycleStatus={cycleStatus}
                onCyclePriority={cyclePriority}
                onDeleteTask={deleteTask}
              />
            )}

            {activeView === 'board' && (
              <Suspense fallback={<div className="py-section text-center text-body-sm text-on-surface-variant">Loading board…</div>}>
                <BoardView
                  tasks={searchedTasks}
                  groups={groups}
                  settings={settings}
                  todayKey={liveNow.todayKey}
                  currentHHMM={liveNow.currentHHMM}
                  viewYear={viewYear}
                  viewMonth={viewMonth}
                  firstAddInputRef={firstBoardAddInputRef}
                  onChangeMonth={(y, m) => {
                    setViewYear(y);
                    setViewMonth(m);
                  }}
                  onJumpToday={handleJumpToday}
                  onAddTask={addTask}
                  onUpdateTask={updateTask}
                  onToggleDone={toggleDone}
                  onCycleStatus={cycleStatus}
                  onCyclePriority={cyclePriority}
                  onDeleteTask={deleteTask}
                  onAddGroup={addGroup}
                  onDeleteGroup={deleteGroup}
                  onJumpToDate={handleJumpToDateFromBoard}
                />
              </Suspense>
            )}

            {activeView === 'settings' && (
              <Suspense fallback={<div className="py-section text-center text-body-sm text-on-surface-variant">Loading settings…</div>}>
                <SettingsView
                  taskCount={tasks.length}
                  groups={groups}
                  settings={settings}
                  dataPath={dataPath}
                  appVersion={appVersion}
                  updateState={updateState}
                  onUpdateSettings={updateSettings}
                  onAddGroup={addGroup}
                  onDeleteGroup={deleteGroup}
                  onCheckForUpdates={() => {
                    if (window.tallyAPI) {
                      void window.tallyAPI.checkForUpdates();
                    } else {
                      setUpdateState({
                        status: 'not-available',
                        version: appVersion,
                        message: 'Updates are only available in the Windows desktop app.',
                      });
                    }
                  }}
                  onDownloadAndInstallUpdate={() => {
                    if (window.tallyAPI) {
                      void window.tallyAPI.downloadAndInstallUpdate();
                    }
                  }}
                  onQuitAndInstall={() => {
                    if (window.tallyAPI) {
                      void window.tallyAPI.quitAndInstall();
                    }
                  }}
                  onTestReminderPopup={() => {
                    if (window.tallyAPI) {
                      void window.tallyAPI.showReminderPopup({
                        title: 'Take a quick stretch & review today’s tasks',
                        body: 'Mini desktop reminders float outside Tally without interrupting your focus.',
                        meta: 'Personal · Reminder preview',
                        date: getTodayKey(),
                      });
                    }
                  }}
                  onToggleLaunchAtStartup={(enabled) => {
                    updateSettings({ launchAtStartup: enabled });
                    if (window.tallyAPI) {
                      void window.tallyAPI.setLaunchAtStartup(enabled);
                    }
                  }}
                  onSetZoom={setZoom}
                  onClearCompleted={clearCompleted}
                  onResetWorkspace={resetWorkspace}
                  onOpenWelcome={() => setActiveView('welcome')}
                />
              </Suspense>
            )}
          </div>
        </main>
      </div>

      {lastDeleted && (
        <UndoToast
          taskTitle={lastDeleted.task.title}
          onUndo={undoDelete}
          onDismiss={dismissUndo}
        />
      )}

      {showZoomHud && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-inverse-surface text-inverse-on-surface shadow-lg border border-outline-variant/25"
        >
          <button
            type="button"
            onClick={() => setZoom(zoomLevel - 0.1)}
            disabled={zoomLevel <= 0.7}
            aria-label="Zoom out"
            className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-white/10 disabled:opacity-40 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              remove
            </span>
          </button>
          <span className="font-mono text-mono-sm px-gutter-xs tabular-nums min-w-[44px] text-center">
            {Math.round(zoomLevel * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom(zoomLevel + 0.1)}
            disabled={zoomLevel >= 1.5}
            aria-label="Zoom in"
            className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-white/10 disabled:opacity-40 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              add
            </span>
          </button>
          {Math.round(zoomLevel * 100) !== 100 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="ml-gutter-xs px-gutter-sm py-0.5 rounded-full bg-primary text-on-primary font-label text-label-sm hover:opacity-90 transition-opacity"
            >
              Reset
            </button>
          )}
        </div>
      )}
    </div>
  );
}
export default App;
