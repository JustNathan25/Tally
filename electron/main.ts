import { app, BrowserWindow, ipcMain, Menu, nativeImage, screen, shell, Tray } from 'electron';
import { autoUpdater } from 'electron-updater';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const DATA_FILENAME = 'tally-data.json';
const WINDOW_STATE_FILENAME = 'window-state.json';

const API_LIMITS = {
  maxDataBytes: 5 * 1024 * 1024, // 5 MB max serialized workspace payload
  updateCheckCooldownMs: 60_000, // 60s between manual GitHub update checks
  maxUpdateChecksPerHour: 15, // well below GitHub's 60 req/hr unauthenticated limit
  maxReminderQueue: 20,
  testPopupCooldownMs: 1_500,
  maxSavesPer10s: 40,
  maxStartupTogglesPer10s: 10,
  maxExternalOpensPer10s: 5,
} as const;

function createRateLimiter(maxCalls: number, windowMs: number) {
  const timestamps: number[] = [];
  return {
    allow(): boolean {
      const now = Date.now();
      while (timestamps.length > 0 && now - timestamps[0] >= windowMs) {
        timestamps.shift();
      }
      if (timestamps.length >= maxCalls) return false;
      timestamps.push(now);
      return true;
    },
    retryAfterSeconds(): number {
      if (timestamps.length === 0) return 0;
      const remainingMs = windowMs - (Date.now() - timestamps[0]);
      return Math.max(1, Math.ceil(remainingMs / 1000));
    },
  };
}

const updateCheckHourlyLimiter = createRateLimiter(API_LIMITS.maxUpdateChecksPerHour, 60 * 60_000);
const saveDataLimiter = createRateLimiter(API_LIMITS.maxSavesPer10s, 10_000);
const startupToggleLimiter = createRateLimiter(API_LIMITS.maxStartupTogglesPer10s, 10_000);
const externalOpenLimiter = createRateLimiter(API_LIMITS.maxExternalOpensPer10s, 10_000);

let lastUpdateCheckAt = 0;
let updateCheckInFlight = false;
let updateDownloadInFlight = false;
let lastTestPopupAt = 0;

interface WindowBoundsState {
  width: number;
  height: number;
  x?: number;
  y?: number;
  isMaximized?: boolean;
}

interface UpdateStatePayload {
  status:
    | 'idle'
    | 'checking'
    | 'available'
    | 'not-available'
    | 'downloading'
    | 'downloaded'
    | 'error';
  version?: string;
  percent?: number;
  message?: string;
}

interface ReminderPopupPayload {
  taskId?: string;
  title: string;
  body?: string;
  meta?: string;
  date?: string;
}

interface StoredShape {
  settings?: {
    themeMode?: string;
    autoUpdate?: boolean;
    minimizeToTray?: boolean;
    launchAtStartup?: boolean;
    zoomLevel?: number;
  };
}

function getDataFilePath(): string {
  const userDataDir = app.getPath('userData');
  if (!existsSync(userDataDir)) {
    mkdirSync(userDataDir, { recursive: true });
  }
  return join(userDataDir, DATA_FILENAME);
}

let cachedData: StoredShape | null = null;
let dataLoadedFromDisk = false;
let writeQueue: Promise<boolean> = Promise.resolve(true);
let pendingWrites = 0;
let hasFlushedBeforeQuit = false;

function loadStoredData(): StoredShape | null {
  if (dataLoadedFromDisk) return cachedData;
  dataLoadedFromDisk = true;
  try {
    const filePath = getDataFilePath();
    if (!existsSync(filePath)) {
      cachedData = null;
      return null;
    }
    const raw = readFileSync(filePath, 'utf-8');
    cachedData = JSON.parse(raw) as StoredShape;
    return cachedData;
  } catch (err) {
    console.error('Failed to load Tally data:', err);
    cachedData = null;
    return null;
  }
}

function saveStoredData(data: unknown): Promise<boolean> {
  if (!saveDataLimiter.allow()) {
    console.warn('Tally save rate limit exceeded; skipping burst write.');
    return Promise.resolve(false);
  }

  let serialized: string;
  try {
    serialized = JSON.stringify(data, null, 2);
  } catch (err) {
    console.error('Failed to serialize Tally data:', err);
    return Promise.resolve(false);
  }

  if (Buffer.byteLength(serialized, 'utf-8') > API_LIMITS.maxDataBytes) {
    console.error(`Refused to save Tally data: payload exceeds ${API_LIMITS.maxDataBytes} bytes.`);
    return Promise.resolve(false);
  }

  cachedData = (data && typeof data === 'object' ? (data as StoredShape) : null);
  dataLoadedFromDisk = true;

  pendingWrites += 1;
  writeQueue = writeQueue
    .catch(() => false)
    .then(async () => {
      try {
        const filePath = getDataFilePath();
        const tmpPath = `${filePath}.tmp`;
        await writeFile(tmpPath, serialized, 'utf-8');
        await rename(tmpPath, filePath);
        return true;
      } catch (err) {
        console.error('Failed to save Tally data:', err);
        return false;
      } finally {
        pendingWrites = Math.max(0, pendingWrites - 1);
      }
    });

  return writeQueue;
}

function getWindowStatePath(): string {
  const userDataDir = app.getPath('userData');
  if (!existsSync(userDataDir)) {
    mkdirSync(userDataDir, { recursive: true });
  }
  return join(userDataDir, WINDOW_STATE_FILENAME);
}

function loadWindowState(): WindowBoundsState | null {
  try {
    const filePath = getWindowStatePath();
    if (!existsSync(filePath)) return null;
    const parsed = JSON.parse(readFileSync(filePath, 'utf-8')) as Partial<WindowBoundsState>;
    if (typeof parsed.width !== 'number' || typeof parsed.height !== 'number') return null;
    return {
      width: parsed.width,
      height: parsed.height,
      ...(typeof parsed.x === 'number' ? { x: parsed.x } : {}),
      ...(typeof parsed.y === 'number' ? { y: parsed.y } : {}),
      isMaximized: Boolean(parsed.isMaximized),
    };
  } catch {
    return null;
  }
}

let windowStateSaveTimer: NodeJS.Timeout | null = null;

function saveWindowStateNow(win: BrowserWindow): void {
  if (win.isDestroyed()) return;
  const bounds = win.getNormalBounds();
  const state: WindowBoundsState = {
    width: Math.max(520, Math.round(bounds.width)),
    height: Math.max(540, Math.round(bounds.height)),
    x: Math.round(bounds.x),
    y: Math.round(bounds.y),
    isMaximized: win.isMaximized(),
  };
  void writeFile(getWindowStatePath(), JSON.stringify(state, null, 2), 'utf-8').catch(() => {});
}

function scheduleSaveWindowState(win: BrowserWindow): void {
  if (windowStateSaveTimer) clearTimeout(windowStateSaveTimer);
  windowStateSaveTimer = setTimeout(() => {
    windowStateSaveTimer = null;
    saveWindowStateNow(win);
  }, 250);
}

function resolveInitialWindowBounds(): {
  width: number;
  height: number;
  x?: number;
  y?: number;
  isMaximized: boolean;
} {
  const primaryWorkArea = screen.getPrimaryDisplay().workArea;
  const defaultWidth = Math.min(1360, Math.max(520, primaryWorkArea.width - 40));
  const defaultHeight = Math.min(880, Math.max(540, primaryWorkArea.height - 40));

  const saved = loadWindowState();
  if (!saved) {
    return { width: defaultWidth, height: defaultHeight, isMaximized: false };
  }

  const displays = screen.getAllDisplays();
  const matchingDisplay =
    typeof saved.x === 'number' && typeof saved.y === 'number'
      ? displays.find((d) => {
          const wa = d.workArea;
          const right = saved.x! + saved.width;
          const bottom = saved.y! + saved.height;
          return (
            right > wa.x + 80 &&
            saved.x! < wa.x + wa.width - 80 &&
            bottom > wa.y + 80 &&
            saved.y! < wa.y + wa.height - 80
          );
        })
      : undefined;

  const targetWorkArea = matchingDisplay?.workArea ?? primaryWorkArea;
  const width = Math.min(targetWorkArea.width, Math.max(520, saved.width));
  const height = Math.min(targetWorkArea.height, Math.max(540, saved.height));

  if (matchingDisplay && typeof saved.x === 'number' && typeof saved.y === 'number') {
    const clampedX = Math.max(
      targetWorkArea.x,
      Math.min(saved.x, targetWorkArea.x + targetWorkArea.width - width),
    );
    const clampedY = Math.max(
      targetWorkArea.y,
      Math.min(saved.y, targetWorkArea.y + targetWorkArea.height - height),
    );
    return {
      width,
      height,
      x: clampedX,
      y: clampedY,
      isMaximized: Boolean(saved.isMaximized),
    };
  }

  return { width, height, isMaximized: Boolean(saved.isMaximized) };
}

function escapeHtml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveAppIconPath(): string | undefined {
  const candidates = [
    join(process.resourcesPath, 'icon.ico'),
    join(__dirname, '../build/icon.ico'),
    join(__dirname, '../build/icon.png'),
  ];
  return candidates.find((p) => existsSync(p));
}

let mainWindow: BrowserWindow | null = null;
let reminderWindow: BrowserWindow | null = null;
let reminderAutoCloseTimer: NodeJS.Timeout | null = null;
let reminderQueueTimer: NodeJS.Timeout | null = null;
const reminderQueue: ReminderPopupPayload[] = [];
let tray: Tray | null = null;
let isQuitting = false;
let currentUpdateState: UpdateStatePayload = { status: 'idle' };

function emitUpdateStatus(state: UpdateStatePayload): void {
  currentUpdateState = state;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('tally:update-status', state);
  }
}

function focusMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (!mainWindow.isVisible()) mainWindow.show();
  mainWindow.focus();
}

function closeReminderPopup(advanceQueue = true): void {
  if (reminderAutoCloseTimer) {
    clearTimeout(reminderAutoCloseTimer);
    reminderAutoCloseTimer = null;
  }
  if (reminderWindow && !reminderWindow.isDestroyed()) {
    reminderWindow.close();
  }
  reminderWindow = null;

  if (advanceQueue && !isQuitting && reminderQueue.length > 0) {
    if (reminderQueueTimer) clearTimeout(reminderQueueTimer);
    reminderQueueTimer = setTimeout(() => {
      reminderQueueTimer = null;
      if (isQuitting || (reminderWindow && !reminderWindow.isDestroyed())) return;
      const next = reminderQueue.shift();
      if (next) openReminderWindow(next);
    }, 250);
  }
}

function buildReminderHtml(payload: ReminderPopupPayload, isDark: boolean): string {
  const bg = isDark ? '#191C1A' : '#FFFFFF';
  const border = isDark ? '#404944' : '#BFC9C3';
  const titleColor = isDark ? '#E1E3E0' : '#191C1A';
  const mutedColor = isDark ? '#BFC9C3' : '#404944';
  const primaryBg = isDark ? '#95D3BA' : '#10533F';
  const primaryFg = isDark ? '#003829' : '#FFFFFF';
  const btnBg = isDark ? '#272B29' : '#F2F4F1';
  const accent = isDark ? '#FFB68C' : '#994703';

  const title = escapeHtml(payload.title);
  const body = payload.body ? escapeHtml(payload.body) : '';
  const meta = payload.meta ? escapeHtml(payload.meta) : 'Reminder';
  const hasTask = Boolean(payload.taskId);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: "Segoe UI", system-ui, -apple-system, sans-serif; }
  html, body { background: transparent; overflow: hidden; user-select: none; }
  .card {
    margin: 8px;
    padding: 14px 15px 12px;
    border-radius: 12px;
    background: ${bg};
    border: 1px solid ${border};
    box-shadow: 0 10px 28px rgba(0,0,0,0.22);
    display: flex;
    flex-direction: column;
    gap: 8px;
    animation: slideIn 180ms cubic-bezier(0.2, 0, 0, 1);
  }
  @keyframes slideIn {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .brand { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .meta { font-size: 11px; font-weight: 600; color: ${accent}; letter-spacing: 0.02em; }
  .close {
    width: 24px; height: 24px; border-radius: 6px; border: none; background: transparent;
    color: ${mutedColor}; cursor: pointer; font-size: 16px; line-height: 1;
    display: inline-flex; align-items: center; justify-content: center; text-decoration: none;
  }
  .close:hover { background: ${btnBg}; color: ${titleColor}; }
  .title {
    font-size: 14px; font-weight: 600; color: ${titleColor}; line-height: 1.3;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .body {
    font-size: 12px; color: ${mutedColor}; line-height: 1.35;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .actions { display: flex; align-items: center; gap: 6px; margin-top: 2px; }
  .btn {
    padding: 5px 10px; border-radius: 6px; font-size: 12px; font-weight: 600;
    text-decoration: none; border: 1px solid ${border}; background: ${btnBg}; color: ${titleColor};
    cursor: pointer; transition: opacity 120ms ease-out;
  }
  .btn:hover { opacity: 0.88; }
  .btn-primary { background: ${primaryBg}; color: ${primaryFg}; border-color: transparent; }
</style>
</head>
<body>
  <div class="card">
    <div class="top">
      <div class="brand">
        <svg width="20" height="20" viewBox="0 0 100 100" aria-hidden="true">
          <defs><clipPath id="b"><path d="M26 55 C26 31, 44 20, 61 23 C74 26, 79 38, 76 52 C72 67, 56 72, 41 70 C31 68, 26 62, 26 55 Z"/></clipPath></defs>
          <rect x="2" y="2" width="96" height="96" rx="23" fill="#10533F"/>
          <polygon points="30,54 12,43 17,55 11,61 30,62" fill="#95D3BA"/>
          <path d="M26 55 C26 31, 44 20, 61 23 C74 26, 79 38, 76 52 C72 67, 56 72, 41 70 C31 68, 26 62, 26 55 Z" fill="#F8FAF6"/>
          <ellipse cx="64" cy="57" rx="17" ry="15" fill="#E07A3A" clip-path="url(#b)"/>
          <path d="M32 48 C34 37, 48 36, 56 43 C57 53, 47 61, 35 59 C31 56, 31 52, 32 48 Z" fill="#38846A"/>
          <polygon points="74,35 88,39.5 74,44.5" fill="#F2A93B"/>
          <circle cx="64.1" cy="35.1" r="3.6" fill="#191C1A"/>
        </svg>
        <span class="meta">Tally · ${meta}</span>
      </div>
      <a class="close" href="tally-action://dismiss" title="Dismiss">×</a>
    </div>
    <div class="title">${title}</div>
    ${body ? `<div class="body">${body}</div>` : ''}
    <div class="actions">
      ${hasTask ? '<a class="btn btn-primary" href="tally-action://done">Mark done</a>' : ''}
      ${hasTask ? '<a class="btn" href="tally-action://snooze">Snooze 10m</a>' : ''}
      <a class="btn ${hasTask ? '' : 'btn-primary'}" href="tally-action://open">Open Tally</a>
    </div>
  </div>
</body>
</html>`;
}

function showReminderPopup(payload: ReminderPopupPayload): void {
  // Rate-limit manual test popups to prevent rapid window creation spam
  if (!payload.taskId) {
    const now = Date.now();
    if (now - lastTestPopupAt < API_LIMITS.testPopupCooldownMs) {
      return;
    }
    lastTestPopupAt = now;
  }

  // If a task reminder is already visible, queue subsequent task reminders instead of cutting it off
  if (payload.taskId && reminderWindow && !reminderWindow.isDestroyed()) {
    const alreadyQueued = reminderQueue.some((item) => item.taskId === payload.taskId);
    if (!alreadyQueued && reminderQueue.length < API_LIMITS.maxReminderQueue) {
      reminderQueue.push(payload);
    }
    return;
  }

  closeReminderPopup(false);
  openReminderWindow(payload);
}

function openReminderWindow(payload: ReminderPopupPayload): void {
  const saved = loadStoredData();
  const isDark = saved?.settings?.themeMode === 'dark';

  const { workArea } = screen.getPrimaryDisplay();
  const width = 356;
  const height = payload.body ? 156 : 132;
  const x = workArea.x + workArea.width - width - 12;
  const y = workArea.y + workArea.height - height - 12;

  reminderWindow = new BrowserWindow({
    width,
    height,
    x,
    y,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: false,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  reminderWindow.setAlwaysOnTop(true, 'floating');

  reminderWindow.webContents.on('will-navigate', (event, url) => {
    event.preventDefault();
    if (!url.startsWith('tally-action://')) return;
    const action = url.replace('tally-action://', '').replace(/\/$/, '');

    if (action === 'open') {
      focusMainWindow();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('tally:reminder-action', {
          action: 'open',
          taskId: payload.taskId,
          date: payload.date,
        });
      }
    } else if (action === 'done' || action === 'snooze') {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('tally:reminder-action', {
          action,
          taskId: payload.taskId,
          date: payload.date,
        });
      }
    }
    closeReminderPopup();
  });

  const html = buildReminderHtml(payload, isDark);
  void reminderWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

  reminderWindow.once('ready-to-show', () => {
    if (reminderWindow && !reminderWindow.isDestroyed()) {
      reminderWindow.showInactive();
    }
  });

  reminderAutoCloseTimer = setTimeout(() => {
    closeReminderPopup();
  }, 18000);
}

function refreshTrayMenu(): void {
  if (!tray) return;
  const saved = loadStoredData();
  const openAtLogin = app.isPackaged
    ? app.getLoginItemSettings({ path: process.execPath, args: ['--startup'] }).openAtLogin
    : Boolean(saved?.settings?.launchAtStartup);

  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() ? 'Hide to Hidden Icons' : 'Open Tally',
        click: () => {
          if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
            mainWindow.hide();
          } else {
            focusMainWindow();
          }
          refreshTrayMenu();
        },
      },
      { type: 'separator' },
      {
        label: 'Open on Windows startup',
        type: 'checkbox',
        checked: openAtLogin,
        click: (menuItem) => {
          setWindowsStartup(menuItem.checked);
          const current = loadStoredData();
          if (current) {
            void saveStoredData({
              ...current,
              settings: { ...(current.settings ?? {}), launchAtStartup: menuItem.checked },
            });
          }
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('tally:startup-changed', menuItem.checked);
          }
          refreshTrayMenu();
        },
      },
      { type: 'separator' },
      {
        label: 'Quit Tally',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]),
  );
}

function setWindowsStartup(enabled: boolean): boolean {
  try {
    if (app.isPackaged) {
      app.setLoginItemSettings({
        openAtLogin: Boolean(enabled),
        path: process.execPath,
        args: ['--startup'],
      });
    }
    return true;
  } catch (err) {
    console.error('Failed to update Windows startup setting:', err);
    return false;
  }
}

function ensureTray(): void {
  if (tray) {
    refreshTrayMenu();
    return;
  }
  const iconPath = resolveAppIconPath();
  if (!iconPath) return;
  const icon = nativeImage.createFromPath(iconPath);
  if (icon.isEmpty()) return;

  tray = new Tray(icon);
  tray.setToolTip('Tally — Personal Task Tracker');
  refreshTrayMenu();
  tray.on('click', () => {
    focusMainWindow();
    refreshTrayMenu();
  });
  tray.on('double-click', () => {
    focusMainWindow();
    refreshTrayMenu();
  });
}

function formatUpdateError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  if (
    msg.includes('404') ||
    msg.includes('ERR_UPDATER_LATEST_VERSION_NOT_FOUND') ||
    msg.includes('No published versions') ||
    msg.includes('Unable to find latest version') ||
    msg.includes('latest.yml')
  ) {
    return 'No published release found on GitHub yet. Publish a release on JustNathan25/Tally to enable updates.';
  }
  if (
    msg.includes('403') ||
    msg.includes('429') ||
    msg.toLowerCase().includes('rate limit')
  ) {
    return 'GitHub rate limit reached. Please wait a few minutes before checking again.';
  }
  if (msg.includes('ERR_INTERNET_DISCONNECTED') || msg.includes('ENOTFOUND')) {
    return 'Unable to reach GitHub. Check your internet connection.';
  }
  if (msg.includes('app-update.yml')) {
    return 'Updates are only available in packaged desktop builds.';
  }
  return `Update check failed: ${msg.split('\n')[0]}`;
}

function setupAutoUpdater(): void {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    emitUpdateStatus({ status: 'checking', message: 'Checking for updates...' });
  });

  autoUpdater.on('update-available', (info) => {
    emitUpdateStatus({
      status: 'available',
      version: info.version,
      message: `Version ${info.version} is available.`,
    });
  });

  autoUpdater.on('update-not-available', () => {
    emitUpdateStatus({
      status: 'not-available',
      version: app.getVersion(),
      message: `You're up to date (v${app.getVersion()}).`,
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    const pct = Math.max(0, Math.min(100, Math.round(progress.percent)));
    const transferredMb = (progress.transferred / (1024 * 1024)).toFixed(1);
    const totalMb = (progress.total / (1024 * 1024)).toFixed(1);
    const speedMb = (progress.bytesPerSecond / (1024 * 1024)).toFixed(1);
    emitUpdateStatus({
      status: 'downloading',
      version: currentUpdateState.version,
      percent: pct,
      message: `Downloading update... ${transferredMb} / ${totalMb} MB (${speedMb} MB/s)`,
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    emitUpdateStatus({
      status: 'downloaded',
      version: info.version,
      percent: 100,
      message: `Version ${info.version} downloaded — click "Restart & update" when you're ready.`,
    });
  });

  autoUpdater.on('error', (err) => {
    emitUpdateStatus({
      status: 'error',
      message: formatUpdateError(err),
    });
  });
}

function createWindow(): void {
  const saved = loadStoredData();
  const isDark = saved?.settings?.themeMode === 'dark';
  const iconPath = resolveAppIconPath();
  const appIcon = iconPath ? nativeImage.createFromPath(iconPath) : undefined;

  const initialBounds = resolveInitialWindowBounds();

  mainWindow = new BrowserWindow({
    width: initialBounds.width,
    height: initialBounds.height,
    ...(typeof initialBounds.x === 'number' ? { x: initialBounds.x } : {}),
    ...(typeof initialBounds.y === 'number' ? { y: initialBounds.y } : {}),
    minWidth: 520,
    minHeight: 540,
    title: 'Tally — Personal Task Tracker',
    icon: appIcon && !appIcon.isEmpty() ? appIcon : iconPath,
    backgroundColor: isDark ? '#111412' : '#F8FAF6',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (appIcon && !appIcon.isEmpty()) {
    mainWindow.setIcon(appIcon);
  }

  mainWindow.once('ready-to-show', () => {
    const savedZoom = saved?.settings?.zoomLevel;
    if (typeof savedZoom === 'number' && savedZoom >= 0.7 && savedZoom <= 1.5) {
      mainWindow?.webContents.setZoomFactor(savedZoom);
    }

    // Always show Tally in Windows Hidden Icons (system tray) while running
    ensureTray();

    const launchedAtStartup = process.argv.includes('--startup');
    if (!launchedAtStartup || saved?.settings?.minimizeToTray !== true) {
      if (initialBounds.isMaximized) {
        mainWindow?.maximize();
      }
      mainWindow?.show();
    }
    refreshTrayMenu();

    if (app.isPackaged && saved?.settings?.autoUpdate === true) {
      setTimeout(() => {
        void autoUpdater.checkForUpdates().catch((err) => {
          emitUpdateStatus({ status: 'error', message: formatUpdateError(err) });
        });
      }, 2500);
    }
  });

  mainWindow.on('show', () => refreshTrayMenu());
  mainWindow.on('hide', () => refreshTrayMenu());
  mainWindow.on('resize', () => {
    if (mainWindow) scheduleSaveWindowState(mainWindow);
  });
  mainWindow.on('move', () => {
    if (mainWindow) scheduleSaveWindowState(mainWindow);
  });
  mainWindow.on('maximize', () => {
    if (mainWindow) saveWindowStateNow(mainWindow);
  });
  mainWindow.on('unmaximize', () => {
    if (mainWindow) saveWindowStateNow(mainWindow);
  });

  mainWindow.on('close', (event) => {
    if (mainWindow) saveWindowStateNow(mainWindow);
    const latest = loadStoredData();
    if (!isQuitting && latest?.settings?.minimizeToTray === true) {
      event.preventDefault();
      ensureTray();
      mainWindow?.hide();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (
      (url.startsWith('https://') || url.startsWith('http://')) &&
      externalOpenLimiter.allow()
    ) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void mainWindow.loadURL(devServerUrl);
  } else {
    void mainWindow.loadFile(join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.setAppUserModelId('com.tally.desktop');

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    focusMainWindow();
  });
}

app.on('before-quit', () => {
  isQuitting = true;
  reminderQueue.length = 0;
  if (reminderQueueTimer) {
    clearTimeout(reminderQueueTimer);
    reminderQueueTimer = null;
  }
  closeReminderPopup(false);
});

app.on('will-quit', (event) => {
  if (pendingWrites > 0 && !hasFlushedBeforeQuit) {
    event.preventDefault();
    hasFlushedBeforeQuit = true;
    void writeQueue
      .catch(() => false)
      .finally(() => {
        if (tray) {
          tray.destroy();
          tray = null;
        }
        app.quit();
      });
    return;
  }

  if (tray) {
    tray.destroy();
    tray = null;
  }
});

app.whenReady().then(() => {
  if (!gotTheLock) return;
  setupAutoUpdater();

  ipcMain.handle('tally:load-data', () => {
    const stored = loadStoredData();
    if (!app.isPackaged) return stored;
    const openAtLogin = app.getLoginItemSettings({
      path: process.execPath,
      args: ['--startup'],
    }).openAtLogin;
    if (!stored) {
      return openAtLogin ? { settings: { launchAtStartup: true } } : null;
    }
    return {
      ...stored,
      settings: {
        ...(stored.settings ?? {}),
        launchAtStartup: openAtLogin,
      },
    };
  });
  ipcMain.handle('tally:save-data', (_event, data: unknown) => saveStoredData(data));
  ipcMain.handle('tally:get-data-path', () => getDataFilePath());
  ipcMain.handle('tally:get-app-version', () => app.getVersion());

  ipcMain.handle('tally:show-reminder-popup', (_event, payload: ReminderPopupPayload) => {
    showReminderPopup(payload);
  });

  ipcMain.handle('tally:set-launch-at-startup', (_event, enabled: boolean): boolean => {
    if (!startupToggleLimiter.allow()) {
      return false;
    }
    const ok = setWindowsStartup(Boolean(enabled));
    refreshTrayMenu();
    return ok;
  });

  ipcMain.handle('tally:set-zoom-factor', (_event, factor: number): number => {
    const clamped = Math.round(Math.max(0.7, Math.min(1.5, Number(factor) || 1)) * 100) / 100;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.setZoomFactor(clamped);
    }
    return clamped;
  });

  ipcMain.handle('tally:check-for-updates', async (): Promise<UpdateStatePayload> => {
    if (!app.isPackaged) {
      const state: UpdateStatePayload = {
        status: 'not-available',
        version: app.getVersion(),
        message: `Running dev build (v${app.getVersion()}). Updates check works in installed builds.`,
      };
      emitUpdateStatus(state);
      return state;
    }

    if (updateCheckInFlight || updateDownloadInFlight) {
      return currentUpdateState;
    }

    const now = Date.now();
    const elapsed = now - lastUpdateCheckAt;
    if (lastUpdateCheckAt > 0 && elapsed < API_LIMITS.updateCheckCooldownMs) {
      const waitSec = Math.max(1, Math.ceil((API_LIMITS.updateCheckCooldownMs - elapsed) / 1000));
      if (currentUpdateState.status === 'available' || currentUpdateState.status === 'downloaded') {
        return currentUpdateState;
      }
      const state: UpdateStatePayload = {
        status: 'not-available',
        version: app.getVersion(),
        message: `Recently checked — wait ${waitSec}s before checking again.`,
      };
      emitUpdateStatus(state);
      return state;
    }

    if (!updateCheckHourlyLimiter.allow()) {
      const waitMin = Math.max(1, Math.ceil(updateCheckHourlyLimiter.retryAfterSeconds() / 60));
      const state: UpdateStatePayload = {
        status: 'error',
        message: `Update check limit reached. Please try again in ~${waitMin} min.`,
      };
      emitUpdateStatus(state);
      return state;
    }

    updateCheckInFlight = true;
    lastUpdateCheckAt = now;
    try {
      emitUpdateStatus({ status: 'checking', message: 'Checking for updates...' });
      await autoUpdater.checkForUpdates();
      return currentUpdateState;
    } catch (err) {
      const state: UpdateStatePayload = {
        status: 'error',
        message: formatUpdateError(err),
      };
      emitUpdateStatus(state);
      return state;
    } finally {
      updateCheckInFlight = false;
    }
  });

  ipcMain.handle('tally:download-and-install-update', async (): Promise<boolean> => {
    if (!app.isPackaged) return false;
    if (
      updateDownloadInFlight ||
      currentUpdateState.status === 'downloading' ||
      currentUpdateState.status === 'downloaded'
    ) {
      return false;
    }
    updateDownloadInFlight = true;
    try {
      emitUpdateStatus({
        status: 'downloading',
        version: currentUpdateState.version,
        percent: 0,
        message: 'Starting update download...',
      });
      await autoUpdater.downloadUpdate();
      return true;
    } catch (err) {
      emitUpdateStatus({
        status: 'error',
        message: formatUpdateError(err),
      });
      return false;
    } finally {
      updateDownloadInFlight = false;
    }
  });

  ipcMain.handle('tally:quit-and-install', () => {
    if (app.isPackaged) {
      isQuitting = true;
      autoUpdater.quitAndInstall(true, true);
    }
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else {
      focusMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
