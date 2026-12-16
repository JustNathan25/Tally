import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import type { ActiveView, UpdateState } from './types';
import { useTallyStore } from './store/useTallyStore';
import { addMinutesToTime, formatTime12h, getTodayKey, parseDateKey } from './utils/dates';
import { TopBar } from './components/TopBar';
import { LeftHoverSidebar } from './components/LeftHoverSidebar';
import { CalendarView } from './components/CalendarView';
import { BoardView } from './components/BoardView';
import { SettingsView } from './components/SettingsView';

const WelcomeScreen = lazy(() =>
  import('./components/WelcomeScreen').then((m) => ({ default: m.WelcomeScreen })),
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
  const [appVersion, setAppVersion] = useState('1.0.0');
  const [updateState, setUpdateState] = useState<UpdateState>({ status: 'idle' });

  const inspectorInputRef = useRef<HTMLInputElement | null>(null);
  const firstBoardAddInputRef = useRef<HTMLInputElement | null>(null);
  const notifiedKeysRef = useRef<Set<string>>(new Set());

  // Subscribe to Electron auto-updater & reminder popup action events
  useEffect(() => {
    if (!window.tallyAPI) return;
    void window.tallyAPI.getAppVersion().then((v) => setAppVersion(v));
    const unsubUpdate = window.tallyAPI.onUpdateStatus((state) => {
      setUpdateState(state);
    });
    const unsubReminder = window.tallyAPI.onReminderAction((payload) => {
      if (payload.action === 'done' && payload.taskId) {
        updateTask(payload.taskId, { status: 'Done' });
      } else if (payload.action === 'snooze' && payload.taskId) {
        const nowDt = new Date();
        const nowHHMM = `${String(nowDt.getHours()).padStart(2, '0')}:${String(nowDt.getMinutes()).padStart(2, '0')}`;
        updateTask(payload.taskId, {
          date: getTodayKey(),
          reminderTime: addMinutesToTime(nowHHMM, 10),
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
      unsubReminder();
    };
  }, [updateTask]);

  // Background reminder check loop (every 15 seconds)
  useEffect(() => {
    if (!isLoaded || !settings.remindersEnabled || !window.tallyAPI) return;

    const checkDueReminders = () => {
      const nowDt = new Date();
      const today = getTodayKey();
      const currentHHMM = `${String(nowDt.getHours()).padStart(2, '0')}:${String(nowDt.getMinutes()).padStart(2, '0')}`;

      for (const task of tasks) {
        if (task.status === 'Done' || !task.reminderTime) continue;
        if (task.date !== today || task.reminderTime !== currentHHMM) continue;

        const key = `${task.id}@${task.date}@${task.reminderTime}`;
        if (notifiedKeysRef.current.has(key)) continue;
        notifiedKeysRef.current.add(key);

        void window.tallyAPI?.showReminderPopup({
          taskId: task.id,
          title: task.title,
          body: task.notes,
          meta: `${task.group} · ${task.priority} · ${formatTime12h(task.reminderTime)}`,
          date: task.date,
        });
        break;
      }
    };

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 15000);
    return () => window.clearInterval(timer);
  }, [isLoaded, settings.remindersEnabled, tasks]);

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
        onSearchChange={setSearchQuery}
        onSwitchView={setActiveView}
        onQuickAdd={handleQuickAdd}
      />

      <div className="flex-1 flex min-h-0 relative">
        <LeftHoverSidebar
          activeView={activeView}
          settings={settings}
          onUpdateSettings={updateSettings}
          onSwitchView={setActiveView}
        />

        <main className="flex-1 min-w-0 px-page-margin py-gutter-xl">
          <div className="max-w-[1440px] mx-auto">
            {activeView === 'calendar' && (
              <CalendarView
                tasks={searchedTasks}
                groups={groups}
                settings={settings}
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
              <BoardView
                tasks={searchedTasks}
                groups={groups}
                settings={settings}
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
            )}

            {activeView === 'settings' && (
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
                onClearCompleted={clearCompleted}
                onResetWorkspace={resetWorkspace}
                onOpenWelcome={() => setActiveView('welcome')}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
export default App;
