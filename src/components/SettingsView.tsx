import { useEffect, useState } from 'react';
import {
  PALETTE_PRESETS,
  type TallySettings,
  type TaskPriority,
  type UpdateState,
} from '../types';

interface SettingsViewProps {
  taskCount: number;
  groups: string[];
  settings: TallySettings;
  dataPath: string;
  appVersion: string;
  updateState: UpdateState;
  onUpdateSettings: (patch: Partial<TallySettings>) => void;
  onAddGroup: (groupName: string) => void;
  onDeleteGroup: (groupName: string) => void;
  onCheckForUpdates: () => void;
  onDownloadAndInstallUpdate: () => void;
  onQuitAndInstall: () => void;
  onTestReminderPopup: () => void;
  onToggleLaunchAtStartup: (enabled: boolean) => void;
  onSetZoom: (factor: number) => void;
  onClearCompleted: () => void;
  onResetWorkspace: () => void;
  onOpenWelcome: () => void;
}

export function SettingsView({
  taskCount,
  groups,
  settings,
  dataPath,
  appVersion,
  updateState,
  onUpdateSettings,
  onAddGroup,
  onDeleteGroup,
  onCheckForUpdates,
  onDownloadAndInstallUpdate,
  onQuitAndInstall,
  onTestReminderPopup,
  onToggleLaunchAtStartup,
  onSetZoom,
  onClearCompleted,
  onResetWorkspace,
  onOpenWelcome,
}: SettingsViewProps) {
  const [savedMessage, setSavedMessage] = useState('Preferences saved');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [confirmingReset, setConfirmingReset] = useState(false);

  useEffect(() => {
    if (!confirmingReset) return;
    const timer = window.setTimeout(() => setConfirmingReset(false), 5000);
    return () => window.clearTimeout(timer);
  }, [confirmingReset]);

  const flashSaved = (label: string) => {
    setSavedMessage(label);
  };

  const handlePaletteSelect = (key: string) => {
    const preset = PALETTE_PRESETS[key];
    if (!preset) return;
    onUpdateSettings({
      palettePreset: key,
      customColors: { ...preset.colors },
    });
    flashSaved(`${preset.label} palette active`);
  };

  const handleColorChange = (channel: 'primary' | 'secondary' | 'tertiary', value: string) => {
    onUpdateSettings({
      palettePreset: 'custom',
      customColors: {
        ...settings.customColors,
        [channel]: value,
      },
    });
    flashSaved('Custom colors updated');
  };

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-gutter-xl">
      {/* Page Title & Save Feedback */}
      <div className="flex flex-wrap items-end justify-between gap-gutter-md pb-gutter-lg border-b border-outline-variant">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">
            Settings &amp; Theme Preferences
          </h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            Customize how Tally looks, when your calendar week starts, and defaults for new tasks.
          </p>
        </div>
        <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-status-done-tint text-on-status-done-tint font-label text-label-md">
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            check_circle
          </span>
          <span>{savedMessage}</span>
        </span>
      </div>

      {/* 1. Workspace Identity Block */}
      <section
        aria-label="Workspace profile"
        className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-xl flex flex-wrap items-center justify-between gap-gutter-lg"
      >
        <div className="flex items-center gap-gutter-lg min-w-0 flex-1">
          <div className="w-12 h-12 rounded-md bg-surface-variant text-primary flex items-center justify-center font-headline text-headline-md shrink-0">
            PT
          </div>
          <div className="flex flex-col gap-gutter-xs min-w-0 flex-1">
            <h2 className="font-title text-title-md text-on-surface">Personal Tasks</h2>
            <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
              Solo workspace · {taskCount} tasks across {groups.join(', ')}
            </p>
            <p className="font-mono text-label-sm text-on-surface-variant/80 truncate" title={dataPath}>
              Stored locally: {dataPath}
            </p>
          </div>
        </div>
        <span className="px-gutter-md py-gutter-xs rounded-full bg-surface-container text-on-surface-variant font-mono text-mono-sm">
          Local mode
        </span>
      </section>

      {/* 2. Appearance & Theme */}
      <section
        aria-label="Appearance and theme"
        className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-md text-on-surface">Appearance</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Choose a comfortable surface palette for day or evening work.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ themeMode: 'light' });
              flashSaved('Light theme active');
            }}
            className={`p-gutter-lg rounded flex items-start gap-gutter-md text-left transition-colors duration-state-change ease-state-change ${
              settings.themeMode === 'light'
                ? 'border-2 border-primary bg-surface-container-low'
                : 'border border-outline-variant bg-surface-container-lowest hover:border-primary'
            }`}
          >
            <span
              className={`material-symbols-outlined text-[20px] mt-0.5 ${
                settings.themeMode === 'light' ? 'text-primary' : 'text-on-surface-variant'
              }`}
              aria-hidden="true"
            >
              light_mode
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface">Warm Stone (Light)</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Low-glare stone canvas with forest sage accents
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ themeMode: 'dark' });
              flashSaved('Dark theme active');
            }}
            className={`p-gutter-lg rounded flex items-start gap-gutter-md text-left transition-colors duration-state-change ease-state-change ${
              settings.themeMode === 'dark'
                ? 'border-2 border-primary bg-surface-container-low'
                : 'border border-outline-variant bg-surface-container-lowest hover:border-primary'
            }`}
          >
            <span
              className={`material-symbols-outlined text-[20px] mt-0.5 ${
                settings.themeMode === 'dark' ? 'text-primary' : 'text-on-surface-variant'
              }`}
              aria-hidden="true"
            >
              dark_mode
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface">Deep Sage (Dark)</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Muted charcoal-green surfaces for low light
              </span>
            </div>
          </button>
        </div>

        {/* Custom Theme Colors */}
        <div className="pt-gutter-md border-t border-outline-variant flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface">Custom Theme Colors</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Pick a comfortable preset or tune primary, secondary, and accent colors
              </span>
            </div>
            <button
              type="button"
              onClick={() => handlePaletteSelect('sage')}
              className="px-gutter-sm py-gutter-xs rounded-sm bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change"
            >
              Reset colors
            </button>
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {Object.entries(PALETTE_PRESETS).map(([key, preset]) => {
              const active = settings.palettePreset === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handlePaletteSelect(key)}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-md transition-colors duration-state-change ease-state-change ${
                    active
                      ? 'border-2 border-primary bg-surface-container-low text-on-surface'
                      : 'border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: preset.colors.primary }}
                    aria-hidden="true"
                  />
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>

          {/* 3-Column Color Pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            {(
              [
                ['primary', 'Primary'],
                ['secondary', 'Secondary'],
                ['tertiary', 'Accent'],
              ] as const
            ).map(([channel, label]) => (
              <label
                key={channel}
                className="p-gutter-md rounded bg-surface-container-low border border-outline-variant flex items-center justify-between gap-gutter-sm cursor-pointer hover:border-primary transition-colors duration-state-change ease-state-change"
              >
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">{label}</span>
                  <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                    {settings.customColors[channel]}
                  </span>
                </div>
                <input
                  type="color"
                  value={settings.customColors[channel]}
                  onChange={(e) => handleColorChange(channel, e.target.value)}
                  aria-label={`${label} color`}
                  className="w-9 h-9 rounded border border-outline-variant bg-transparent cursor-pointer p-0"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Live Theme & Status Pill Preview */}
        <div className="pt-gutter-md border-t border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <span className="font-label text-label-md text-on-surface-variant">
            Live theme preview
          </span>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="px-gutter-md py-gutter-xs rounded-sm bg-primary text-on-primary font-label text-label-md">
              + Add task
            </span>
            <span className="px-gutter-md py-gutter-xs rounded-sm bg-secondary text-on-secondary font-label text-label-md">
              Today
            </span>
            <span className="px-gutter-md py-gutter-xs rounded-sm bg-tertiary text-on-tertiary font-label text-label-md">
              Personal
            </span>
            <span className="px-gutter-md py-gutter-xs rounded-sm bg-status-done text-on-status-done font-label text-label-md">
              Done
            </span>
            <span className="px-gutter-md py-gutter-xs rounded-sm bg-status-working text-on-status-working font-label text-label-md">
              Working on it
            </span>
          </div>
        </div>
      </section>

      {/* 3. Calendar & Display Preferences */}
      <section
        aria-label="Calendar and display preferences"
        className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-md text-on-surface">Calendar &amp; Display</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Control week layout and which tasks appear on the grid.
          </p>
        </div>

        <div className="divide-y divide-outline-variant">
          <div className="py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface">Week starts on</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                First column of the month calendar grid
              </span>
            </div>
            <div className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded bg-surface-container border border-outline-variant">
              {(
                [
                  ['sun', 'Sunday'],
                  ['mon', 'Monday'],
                ] as const
              ).map(([val, label]) => {
                const active = settings.weekStartsOn === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ weekStartsOn: val });
                      flashSaved('Week layout updated');
                    }}
                    className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change ${
                      active
                        ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="py-gutter-md flex items-center justify-between gap-gutter-md cursor-pointer">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface">Show completed tasks</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Keep Done tasks visible on calendar days and board tables
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.showCompleted}
              onChange={(e) => {
                onUpdateSettings({ showCompleted: e.target.checked });
                flashSaved('Preferences saved');
              }}
              className="w-4 h-4 rounded border-outline text-primary focus:ring-primary bg-surface-container-low"
            />
          </label>

          <label className="py-gutter-md flex items-center justify-between gap-gutter-md cursor-pointer">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface">
                Show upcoming tasks strip
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Display the translucent next-4 tasks bar below the calendar
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.showUpcoming}
              onChange={(e) => {
                onUpdateSettings({ showUpcoming: e.target.checked });
                flashSaved('Preferences saved');
              }}
              className="w-4 h-4 rounded border-outline text-primary focus:ring-primary bg-surface-container-low"
            />
          </label>

          <div className="py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface">Display zoom</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Hold Ctrl and scroll your mouse wheel anywhere, or press Ctrl+0 to reset
              </span>
            </div>
            <div className="inline-flex items-center gap-gutter-xs">
              <div className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded bg-surface-container border border-outline-variant">
                <button
                  type="button"
                  onClick={() => {
                    onSetZoom((settings.zoomLevel ?? 1) - 0.1);
                    flashSaved('Zoom updated');
                  }}
                  disabled={(settings.zoomLevel ?? 1) <= 0.7}
                  aria-label="Zoom out"
                  className="w-7 h-7 rounded-sm inline-flex items-center justify-center text-on-surface hover:bg-surface-container-lowest disabled:opacity-40 transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    remove
                  </span>
                </button>
                <span className="font-mono text-mono-sm text-on-surface px-gutter-sm tabular-nums min-w-[48px] text-center">
                  {Math.round((settings.zoomLevel ?? 1) * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onSetZoom((settings.zoomLevel ?? 1) + 0.1);
                    flashSaved('Zoom updated');
                  }}
                  disabled={(settings.zoomLevel ?? 1) >= 1.5}
                  aria-label="Zoom in"
                  className="w-7 h-7 rounded-sm inline-flex items-center justify-center text-on-surface hover:bg-surface-container-lowest disabled:opacity-40 transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    add
                  </span>
                </button>
              </div>
              {Math.round((settings.zoomLevel ?? 1) * 100) !== 100 && (
                <button
                  type="button"
                  onClick={() => {
                    onSetZoom(1);
                    flashSaved('Zoom reset to 100%');
                  }}
                  className="px-gutter-sm py-gutter-xs rounded bg-surface-container-low border border-outline-variant hover:border-primary font-label text-label-md text-on-surface transition-colors"
                >
                  Reset 100%
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Task & Board Defaults */}
      <section
        aria-label="Task and board defaults"
        className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-md text-on-surface">Task &amp; Board Defaults</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Pre-selected values when using quick-add on the calendar or board.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="pref-default-group"
              className="font-label text-label-md text-on-surface-variant"
            >
              Default category
            </label>
            <select
              id="pref-default-group"
              value={settings.defaultGroup}
              onChange={(e) => {
                onUpdateSettings({ defaultGroup: e.target.value });
                flashSaved('Default category updated');
              }}
              className="w-full px-gutter-md py-gutter-sm rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="pref-default-priority"
              className="font-label text-label-md text-on-surface-variant"
            >
              Default priority
            </label>
            <select
              id="pref-default-priority"
              value={settings.defaultPriority}
              onChange={(e) => {
                onUpdateSettings({ defaultPriority: e.target.value as TaskPriority });
                flashSaved('Default priority updated');
              }}
              className="w-full px-gutter-md py-gutter-sm rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="Medium">Medium priority</option>
              <option value="High">High priority</option>
              <option value="Low">Low priority</option>
            </select>
          </div>
        </div>

        {/* Manage Categories */}
        <div className="pt-gutter-md border-t border-outline-variant flex flex-col gap-gutter-sm">
          <span className="font-label text-label-md text-on-surface-variant">
            Manage categories
          </span>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {groups.map((cat) => (
              <span
                key={cat}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-surface-container border border-outline-variant font-label text-label-md text-on-surface"
              >
                <span>{cat}</span>
                {groups.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${cat} category`}
                    onClick={() => {
                      onDeleteGroup(cat);
                      flashSaved(`Removed "${cat}"`);
                    }}
                    className="text-on-surface-variant hover:text-error leading-none"
                  >
                    ×
                  </button>
                )}
              </span>
            ))}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = newCategoryName.trim();
                if (!clean) return;
                onAddGroup(clean);
                setNewCategoryName('');
                flashSaved(`Added "${clean}"`);
              }}
              className="inline-flex items-center gap-gutter-xs"
            >
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="New category..."
                aria-label="New category name"
                className="w-36 px-gutter-sm py-gutter-xs rounded bg-surface-container-low border border-outline-variant font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <button
                type="submit"
                className="px-gutter-sm py-gutter-xs rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors duration-state-change ease-state-change"
              >
                Add
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* 5. Reminders & Desktop Popups */}
      <section
        aria-label="Reminders and desktop notifications"
        className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <div className="flex flex-wrap items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-title text-title-md text-on-surface">
              Reminders &amp; Mini Popups
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Show a calm floating reminder popup in the corner of your screen when a scheduled task
              is due.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onTestReminderPopup();
              flashSaved('Test reminder sent');
            }}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container-low transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              notifications_active
            </span>
            <span>Test popup</span>
          </button>
        </div>

        <div className="divide-y divide-outline-variant">
          <label className="py-gutter-md flex items-center justify-between gap-gutter-md cursor-pointer">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface">
                Desktop reminder popups
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Pop up a mini reminder card outside Tally when a task’s reminder time arrives
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.remindersEnabled}
              onChange={(e) => {
                onUpdateSettings({ remindersEnabled: e.target.checked });
                flashSaved(e.target.checked ? 'Reminders enabled' : 'Reminders muted');
              }}
              className="w-4 h-4 rounded border-outline text-primary focus:ring-primary bg-surface-container-low"
            />
          </label>

          <label className="py-gutter-md flex items-center justify-between gap-gutter-md cursor-pointer">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface">
                Keep Tally in Hidden Icons (system tray) when closed
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Hide to Windows Hidden Icons on close so scheduled reminders keep firing in the
                background (single-click the bird icon to reopen)
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.minimizeToTray}
              onChange={(e) => {
                onUpdateSettings({ minimizeToTray: e.target.checked });
                flashSaved(
                  e.target.checked ? 'Hidden Icons tray mode enabled' : 'Hidden Icons tray mode disabled',
                );
              }}
              className="w-4 h-4 rounded border-outline text-primary focus:ring-primary bg-surface-container-low"
            />
          </label>

          <label className="py-gutter-md flex items-center justify-between gap-gutter-md cursor-pointer">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface">
                Open Tally on Windows startup
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Start Tally automatically when you sign in (starts quietly in Hidden Icons if tray
                mode is enabled)
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.launchAtStartup}
              onChange={(e) => {
                onToggleLaunchAtStartup(e.target.checked);
                flashSaved(
                  e.target.checked ? 'Windows startup enabled' : 'Windows startup disabled',
                );
              }}
              className="w-4 h-4 rounded border-outline text-primary focus:ring-primary bg-surface-container-low"
            />
          </label>
        </div>
      </section>

      {/* 6. Software Updates */}
      <section
        aria-label="Software updates"
        className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <div className="flex flex-wrap items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-sm">
              <h2 className="font-title text-title-md text-on-surface">Software Updates</h2>
              <span className="px-gutter-sm py-0.5 rounded-full bg-surface-container text-on-surface-variant font-mono text-mono-sm tabular-nums">
                v{appVersion}
              </span>
            </div>
            <p className="font-body text-body-sm text-on-surface-variant">
              Check for new versions of Tally or enable automatic update checks on startup.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {updateState.status === 'available' && (
              <button
                type="button"
                onClick={onDownloadAndInstallUpdate}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  download
                </span>
                <span>Update{updateState.version ? ` to v${updateState.version}` : ''}</span>
              </button>
            )}

            {updateState.status === 'downloaded' && (
              <button
                type="button"
                onClick={onQuitAndInstall}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  restart_alt
                </span>
                <span>Restart &amp; update</span>
              </button>
            )}

            <button
              type="button"
              onClick={onCheckForUpdates}
              disabled={updateState.status === 'checking' || updateState.status === 'downloading'}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container-low disabled:opacity-60 disabled:cursor-not-allowed transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                refresh
              </span>
              <span>
                {updateState.status === 'checking' ? 'Checking...' : 'Check for updates'}
              </span>
            </button>
          </div>
        </div>

        {/* Status Feedback & Download Progress */}
        {updateState.status !== 'idle' && (
          <div className="rounded bg-surface-container-low border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span
                className={`font-label text-label-md ${
                  updateState.status === 'error'
                    ? 'text-error'
                    : updateState.status === 'available' || updateState.status === 'downloaded'
                      ? 'text-primary'
                      : 'text-on-surface'
                }`}
              >
                {updateState.message}
              </span>
              {updateState.status === 'downloading' && typeof updateState.percent === 'number' && (
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  {updateState.percent}%
                </span>
              )}
            </div>

            {updateState.status === 'downloading' && (
              <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-200 ease-out"
                  style={{ width: `${updateState.percent ?? 0}%` }}
                />
              </div>
            )}
          </div>
        )}

        <label className="pt-gutter-md border-t border-outline-variant flex items-center justify-between gap-gutter-md cursor-pointer">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-on-surface">
              Auto-check for updates
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">
              Automatically check for updates when Tally opens (off by default)
            </span>
          </div>
          <input
            type="checkbox"
            checked={settings.autoUpdate}
            onChange={(e) => {
              onUpdateSettings({ autoUpdate: e.target.checked });
              flashSaved(e.target.checked ? 'Auto-update enabled' : 'Auto-update disabled');
            }}
            className="w-4 h-4 rounded border-outline text-primary focus:ring-primary bg-surface-container-low"
          />
        </label>
      </section>

      {/* 6. Workspace Data & Welcome */}
      <section
        aria-label="Workspace data actions"
        className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-xl flex flex-wrap items-center justify-between gap-gutter-lg"
      >
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-md text-on-surface">Workspace Data</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Clear finished items, reset to a fresh empty workspace, or revisit the welcome screen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onOpenWelcome}
            className="px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container-low transition-colors duration-state-change ease-state-change"
          >
            Welcome screen
          </button>
          <button
            type="button"
            onClick={() => {
              onClearCompleted();
              flashSaved('Completed tasks cleared');
            }}
            className="px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container-low transition-colors duration-state-change ease-state-change"
          >
            Clear completed
          </button>
          {confirmingReset ? (
            <div className="inline-flex items-center gap-gutter-xs">
              <button
                type="button"
                onClick={() => {
                  onResetWorkspace();
                  setConfirmingReset(false);
                  flashSaved('Workspace reset');
                }}
                className="px-gutter-md py-gutter-sm rounded bg-error text-on-error font-label text-label-md hover:opacity-90 transition-opacity duration-state-change ease-state-change"
              >
                Confirm reset?
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="px-gutter-sm py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant font-label text-label-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="px-gutter-md py-gutter-sm rounded bg-error-container text-on-error-container font-label text-label-md hover:opacity-90 transition-opacity duration-state-change ease-state-change"
            >
              Reset workspace
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
