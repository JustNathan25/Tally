import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import type { ActiveView, UpdateState } from './types';
import { useTallyStore } from './store/useTallyStore';
import { getTodayKey, parseDateKey } from './utils/dates';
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

  // Subscribe to Electron auto-updater events & fetch current app version
  useEffect(() => {
    if (!window.tallyAPI) return;
    void window.tallyAPI.getAppVersion().then((v) => setAppVersion(v));
    const unsubscribe = window.tallyAPI.onUpdateStatus((state) => {
      setUpdateState(state);
    });
    return unsubscribe;
  }, []);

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
