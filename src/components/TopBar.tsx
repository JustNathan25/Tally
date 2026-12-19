import type { RefObject } from 'react';
import type { ActiveView, UpdateState } from '../types';
import { TallyLogo } from './TallyLogo';

interface TopBarProps {
  activeView: ActiveView;
  searchQuery: string;
  updateState: UpdateState;
  zoomLevel: number;
  searchInputRef: RefObject<HTMLInputElement>;
  onSearchChange: (q: string) => void;
  onSwitchView: (view: ActiveView) => void;
  onQuickAdd: () => void;
  onResetZoom: () => void;
}

export function TopBar({
  activeView,
  searchQuery,
  updateState,
  zoomLevel,
  searchInputRef,
  onSearchChange,
  onSwitchView,
  onQuickAdd,
  onResetZoom,
}: TopBarProps) {
  const isSettings = activeView === 'settings';
  const hasUpdate = updateState.status === 'available' || updateState.status === 'downloaded';
  const zoomPercent = Math.round(zoomLevel * 100);

  return (
    <header className="sticky top-0 z-30 bg-surface-container-lowest border-b border-outline-variant px-gutter-lg sm:px-page-margin py-gutter-sm sm:py-gutter-md">
      <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-gutter-sm sm:gap-gutter-lg">
        {/* Brand & Workspace Identity */}
        <button
          type="button"
          onClick={() => onSwitchView('calendar')}
          className="flex items-center gap-gutter-sm sm:gap-gutter-md text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded shrink-0"
        >
          <TallyLogo className="w-8 h-8" />
          <div className="flex items-baseline gap-gutter-sm">
            <span className="font-title text-title-md text-on-surface">Tally</span>
            <span className="hidden md:inline text-outline-variant" aria-hidden="true">
              /
            </span>
            <span className="hidden md:inline font-body text-body-sm text-on-surface-variant">
              {isSettings ? 'Settings' : 'Personal Tasks'}
            </span>
          </div>
        </button>

        {isSettings ? (
          /* Minimal Back Action on Settings Screen */
          <button
            type="button"
            onClick={() => onSwitchView('calendar')}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to workspace</span>
          </button>
        ) : (
          <>
            {/* Primary View Switcher */}
            <div
              role="tablist"
              aria-label="Workspace views"
              className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded bg-surface-container border border-outline-variant"
            >
              <button
                role="tab"
                type="button"
                aria-selected={activeView === 'calendar'}
                onClick={() => onSwitchView('calendar')}
                className={`inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-sm font-label transition-colors duration-state-change ease-state-change ${
                  activeView === 'calendar'
                    ? 'bg-surface-container-lowest text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  calendar_month
                </span>
                <span className="text-label-lg">Calendar</span>
              </button>

              <button
                role="tab"
                type="button"
                aria-selected={activeView === 'board'}
                onClick={() => onSwitchView('board')}
                className={`inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-sm font-label transition-colors duration-state-change ease-state-change ${
                  activeView === 'board'
                    ? 'bg-surface-container-lowest text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  view_list
                </span>
                <span className="text-label-lg">Board</span>
              </button>
            </div>

            {/* Global Search, Zoom Reset Pill, Settings Icon & Primary Add Action */}
            <div className="flex items-center gap-gutter-sm">
              {zoomPercent !== 100 && (
                <button
                  type="button"
                  onClick={onResetZoom}
                  title="Click to reset zoom to 100% (Ctrl+0)"
                  className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded bg-surface-container border border-outline-variant hover:border-primary font-mono text-mono-sm text-on-surface-variant hover:text-primary transition-colors duration-state-change ease-state-change tabular-nums"
                >
                  <span>{zoomPercent}%</span>
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    restart_alt
                  </span>
                </button>
              )}
              <div className="relative">
                <span
                  className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      onSearchChange('');
                      e.currentTarget.blur();
                    }
                  }}
                  placeholder="Filter..."
                  aria-label="Filter tasks"
                  className="w-28 sm:w-44 lg:w-56 pl-8 sm:pl-9 pr-2.5 sm:pr-3 py-gutter-xs rounded bg-surface-container-low border border-outline-variant font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent focus:bg-surface-container-lowest transition-colors duration-state-change ease-state-change"
                />
              </div>

              <button
                type="button"
                onClick={() => onSwitchView('settings')}
                aria-label="Settings and theme preferences"
                title={
                  hasUpdate ? `Update available (v${updateState.version ?? ''})` : 'Settings & Theme'
                }
                className="relative inline-flex items-center justify-center w-9 h-9 rounded border bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:bg-surface-container-low hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  tune
                </span>
                {hasUpdate && (
                  <span
                    className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-secondary ring-2 ring-surface-container-lowest"
                    aria-label="Update available"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={onQuickAdd}
                aria-label="Add task"
                title="Add task (N)"
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-sm sm:px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container-lowest transition-colors duration-state-change ease-state-change shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add
                </span>
                <span className="hidden sm:inline text-label-lg">Add task</span>
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
