import { useEffect, useState } from 'react';
import type { ActiveView, TallySettings, TaskPriority } from '../types';

interface LeftHoverSidebarProps {
  activeView: ActiveView;
  settings: TallySettings;
  onUpdateSettings: (patch: Partial<TallySettings>) => void;
  onSwitchView: (view: ActiveView) => void;
}

export function LeftHoverSidebar({
  activeView,
  settings,
  onUpdateSettings,
  onSwitchView,
}: LeftHoverSidebarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Close the slide-over drawer automatically when shrinking into mini-window (< 640px)
  useEffect(() => {
    if (!drawerOpen) return;
    const mq = window.matchMedia('(min-width: 640px)');
    const handleChange = (e: MediaQueryListEvent) => {
      if (!e.matches) setDrawerOpen(false);
    };
    if (!mq.matches) {
      setDrawerOpen(false);
      return;
    }
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, [drawerOpen]);

  return (
    <>
      {/* Left-Edge Hover Trigger & Revealable Sidebar (desktop widths) */}
      <div
        className={`hidden sm:block group/edge fixed top-[61px] left-0 bottom-0 z-20 transition-all ${
          drawerOpen ? 'w-[72px]' : 'w-3 hover:w-[72px]'
        }`}
      >
        <aside
          aria-label="Workspace sidebar"
          className={`w-[72px] h-full bg-surface-container-lowest border-r border-outline-variant shadow-md flex flex-col items-center justify-between py-gutter-lg transition-transform duration-surface-enter ease-surface-enter ${
            drawerOpen ? 'translate-x-0' : '-translate-x-full group-hover/edge:translate-x-0'
          }`}
        >
          <div className="flex flex-col items-center gap-gutter-sm w-full px-gutter-xs">
            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              aria-expanded={drawerOpen}
              className={`w-full py-gutter-sm rounded flex flex-col items-center gap-gutter-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change ${
                drawerOpen || activeView === 'settings'
                  ? 'bg-surface-variant text-primary'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-primary'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                tune
              </span>
              <span className="font-label text-label-sm">Quick</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                onSwitchView('settings');
              }}
              className={`w-full py-gutter-sm rounded flex flex-col items-center gap-gutter-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change ${
                activeView === 'settings'
                  ? 'bg-surface-variant text-primary'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-primary'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                settings
              </span>
              <span className="font-label text-label-sm">Settings</span>
            </button>
          </div>

          <div className="flex flex-col items-center gap-gutter-sm w-full px-gutter-xs">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                onSwitchView('welcome');
              }}
              title="Welcome screen"
              className="w-full py-gutter-sm rounded flex flex-col items-center gap-gutter-xs text-on-surface-variant hover:bg-surface-container-low hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                flutter
              </span>
              <span className="font-label text-label-sm">Welcome</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Quick Settings Slide-Over Drawer */}
      {drawerOpen && (
        <>
          <div
            className="hidden sm:block fixed inset-0 top-[61px] bg-black/15 z-20"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="Quick Settings and Theme Preferences"
            className="hidden sm:flex fixed top-[61px] left-[72px] bottom-0 w-80 bg-surface-container-lowest border-r border-outline-variant shadow-lg z-30 p-gutter-xl flex-col gap-gutter-xl overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-gutter-md pb-gutter-md border-b border-outline-variant">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-title text-title-md text-on-surface">Settings &amp; Theme</h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Appearance and workspace defaults
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close settings panel"
                className="inline-flex items-center justify-center w-8 h-8 rounded bg-surface-container-low text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {/* Theme Mode */}
            <div className="flex flex-col gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">Appearance</span>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ themeMode: 'light' })}
                  className={`p-gutter-md rounded flex flex-col items-start gap-gutter-xs text-left transition-colors duration-state-change ease-state-change ${
                    settings.themeMode === 'light'
                      ? 'border-2 border-primary bg-surface-container-low'
                      : 'border border-outline-variant bg-surface-container-lowest hover:border-primary'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      settings.themeMode === 'light' ? 'text-primary' : 'text-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  >
                    light_mode
                  </span>
                  <span className="font-label text-label-md text-on-surface">Warm Stone</span>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateSettings({ themeMode: 'dark' })}
                  className={`p-gutter-md rounded flex flex-col items-start gap-gutter-xs text-left transition-colors duration-state-change ease-state-change ${
                    settings.themeMode === 'dark'
                      ? 'border-2 border-primary bg-surface-container-low'
                      : 'border border-outline-variant bg-surface-container-lowest hover:border-primary'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      settings.themeMode === 'dark' ? 'text-primary' : 'text-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  >
                    dark_mode
                  </span>
                  <span className="font-label text-label-md text-on-surface">Deep Sage</span>
                </button>
              </div>
            </div>

            {/* Calendar Preferences */}
            <div className="flex flex-col gap-gutter-md">
              <span className="font-label text-label-md text-on-surface-variant">
                Calendar &amp; Display
              </span>

              <label className="flex items-center justify-between gap-gutter-md cursor-pointer">
                <span className="font-body text-body-sm text-on-surface">Show completed tasks</span>
                <input
                  type="checkbox"
                  checked={settings.showCompleted}
                  onChange={(e) => onUpdateSettings({ showCompleted: e.target.checked })}
                  className="rounded border-outline text-primary focus:ring-primary bg-surface-container-low"
                />
              </label>

              <label className="flex items-center justify-between gap-gutter-md cursor-pointer">
                <span className="font-body text-body-sm text-on-surface">Show upcoming strip</span>
                <input
                  type="checkbox"
                  checked={settings.showUpcoming}
                  onChange={(e) => onUpdateSettings({ showUpcoming: e.target.checked })}
                  className="rounded border-outline text-primary focus:ring-primary bg-surface-container-low"
                />
              </label>

              <div className="flex flex-col gap-gutter-xs">
                <span className="font-body text-body-sm text-on-surface">
                  Default new task priority
                </span>
                <select
                  value={settings.defaultPriority}
                  onChange={(e) =>
                    onUpdateSettings({ defaultPriority: e.target.value as TaskPriority })
                  }
                  className="w-full px-gutter-md py-gutter-xs rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="Medium">Medium priority</option>
                  <option value="High">High priority</option>
                  <option value="Low">Low priority</option>
                </select>
              </div>
            </div>

            <div className="mt-auto pt-gutter-md border-t border-outline-variant">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onSwitchView('settings');
                }}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface hover:border-primary transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  palette
                </span>
                <span>All settings &amp; custom colors</span>
              </button>
            </div>
          </aside>
        </>
      )}
    </>
  );
}
