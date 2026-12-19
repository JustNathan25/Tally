export type TaskStatus = 'Not started' | 'Working on it' | 'Done' | 'Stuck';
export type TaskPriority = 'Low' | 'Medium' | 'High';
export type RecurrenceRule = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';
export type ThemeMode = 'light' | 'dark';
export type WeekStart = 'sun' | 'mon';
export type ActiveView = 'welcome' | 'calendar' | 'board' | 'settings';

export interface Task {
  id: string;
  title: string;
  notes?: string;
  date: string; // YYYY-MM-DD
  reminderTime?: string; // HH:mm (24-hour)
  recurrence?: RecurrenceRule;
  status: TaskStatus;
  priority: TaskPriority;
  group: string;
}

export interface CustomColors {
  primary: string;
  secondary: string;
  tertiary: string;
}

export interface TallySettings {
  themeMode: ThemeMode;
  customColors: CustomColors;
  palettePreset: string;
  weekStartsOn: WeekStart;
  showCompleted: boolean;
  showUpcoming: boolean;
  defaultGroup: string;
  defaultPriority: TaskPriority;
  hasSeenWelcome: boolean;
  autoUpdate: boolean;
  remindersEnabled: boolean;
  minimizeToTray: boolean;
  launchAtStartup: boolean;
  zoomLevel: number;
}

export interface ReminderPopupPayload {
  taskId?: string;
  title: string;
  body?: string;
  meta?: string;
  date?: string;
}

export interface ReminderActionPayload {
  action: 'open' | 'done' | 'snooze';
  taskId?: string;
  date?: string;
}

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error';

export interface UpdateState {
  status: UpdateStatus;
  version?: string;
  percent?: number;
  message?: string;
}

export interface TallyData {
  tasks: Task[];
  groups: string[];
  settings: TallySettings;
}

export interface TallyElectronAPI {
  loadData: () => Promise<Partial<TallyData> | null>;
  saveData: (data: TallyData) => Promise<boolean>;
  getDataPath: () => Promise<string>;
  getAppVersion: () => Promise<string>;
  checkForUpdates: () => Promise<UpdateState>;
  downloadAndInstallUpdate: () => Promise<boolean>;
  quitAndInstall: () => Promise<void>;
  onUpdateStatus: (callback: (state: UpdateState) => void) => () => void;
  showReminderPopup: (payload: ReminderPopupPayload) => Promise<void>;
  onReminderAction: (callback: (payload: ReminderActionPayload) => void) => () => void;
  setLaunchAtStartup: (enabled: boolean) => Promise<boolean>;
  onStartupChanged: (callback: (enabled: boolean) => void) => () => void;
  setZoomFactor: (factor: number) => Promise<number>;
  platform: string;
}

declare global {
  interface Window {
    tallyAPI?: TallyElectronAPI;
  }
}

export const STATUS_ORDER: TaskStatus[] = ['Not started', 'Working on it', 'Done', 'Stuck'];
export const PRIORITY_ORDER: TaskPriority[] = ['Low', 'Medium', 'High'];

export const RECURRENCE_LABELS: Record<RecurrenceRule, string> = {
  none: 'No repeat',
  daily: 'Daily',
  weekdays: 'Weekdays',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

export const STATUS_CLASSES: Record<TaskStatus, string> = {
  Done: 'bg-status-done text-on-status-done',
  'Working on it': 'bg-status-working text-on-status-working',
  Stuck: 'bg-status-stuck text-on-status-stuck',
  'Not started': 'bg-status-todo text-on-status-todo',
};

export const STATUS_DOT_CLASSES: Record<TaskStatus, string> = {
  Done: 'bg-status-done',
  'Working on it': 'bg-status-working',
  Stuck: 'bg-status-stuck',
  'Not started': 'bg-status-todo',
};

export const PRIORITY_CLASSES: Record<TaskPriority, string> = {
  High: 'bg-priority-high-tint text-on-priority-high-tint',
  Medium: 'bg-priority-medium-tint text-on-priority-medium-tint',
  Low: 'bg-priority-low-tint text-on-priority-low-tint',
};

export const PALETTE_PRESETS: Record<string, { label: string; colors: CustomColors }> = {
  sage: {
    label: 'Forest Sage',
    colors: { primary: '#10533F', secondary: '#994703', tertiary: '#713835' },
  },
  teal: {
    label: 'Ocean Teal',
    colors: { primary: '#1F6E78', secondary: '#C86D2A', tertiary: '#3E5C76' },
  },
  terracotta: {
    label: 'Warm Terracotta',
    colors: { primary: '#A84A32', secondary: '#2E6F73', tertiary: '#6B5A3E' },
  },
  amber: {
    label: 'Earthy Olive',
    colors: { primary: '#5A6B32', secondary: '#B86B11', tertiary: '#4A5D6E' },
  },
};

export const DEFAULT_GROUPS = ['Personal', 'Work', 'Study', 'Errands'];

export const DEFAULT_SETTINGS: TallySettings = {
  themeMode: 'light',
  customColors: { ...PALETTE_PRESETS.sage.colors },
  palettePreset: 'sage',
  weekStartsOn: 'sun',
  showCompleted: true,
  showUpcoming: true,
  defaultGroup: 'Personal',
  defaultPriority: 'Medium',
  hasSeenWelcome: false,
  autoUpdate: false,
  remindersEnabled: true,
  minimizeToTray: false,
  launchAtStartup: false,
  zoomLevel: 1,
};
