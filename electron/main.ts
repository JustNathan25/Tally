import { app, BrowserWindow, ipcMain, nativeImage, shell } from 'electron';
import { autoUpdater } from 'electron-updater';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DATA_FILENAME = 'tally-data.json';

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

function getDataFilePath(): string {
  const userDataDir = app.getPath('userData');
  if (!existsSync(userDataDir)) {
    mkdirSync(userDataDir, { recursive: true });
  }
  return join(userDataDir, DATA_FILENAME);
}

function loadStoredData(): unknown | null {
  try {
    const filePath = getDataFilePath();
    if (!existsSync(filePath)) return null;
    const raw = readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to load Tally data:', err);
    return null;
  }
}

function saveStoredData(data: unknown): boolean {
  try {
    const filePath = getDataFilePath();
    const tmpPath = `${filePath}.tmp`;
    writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
    renameSync(tmpPath, filePath);
    return true;
  } catch (err) {
    console.error('Failed to save Tally data:', err);
    return false;
  }
}

let mainWindow: BrowserWindow | null = null;
let currentUpdateState: UpdateStatePayload = { status: 'idle' };
let restartAfterDownload = false;

function emitUpdateStatus(state: UpdateStatePayload): void {
  currentUpdateState = state;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('tally:update-status', state);
  }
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
      message: `Version ${info.version} ready — installing & restarting Tally...`,
    });
    if (restartAfterDownload) {
      restartAfterDownload = false;
      setTimeout(() => {
        // isSilent = true (no installer wizard UI), isForceRunAfter = true (auto-relaunch Tally)
        autoUpdater.quitAndInstall(true, true);
      }, 900);
    }
  });

  autoUpdater.on('error', (err) => {
    restartAfterDownload = false;
    emitUpdateStatus({
      status: 'error',
      message: formatUpdateError(err),
    });
  });
}

function resolveAppIconPath(): string | undefined {
  const candidates = [
    join(process.resourcesPath, 'icon.ico'),
    join(__dirname, '../build/icon.ico'),
    join(__dirname, '../build/icon.png'),
  ];
  return candidates.find((p) => existsSync(p));
}

function createWindow(): void {
  const saved = loadStoredData() as {
    settings?: { themeMode?: string; autoUpdate?: boolean };
  } | null;
  const isDark = saved?.settings?.themeMode === 'dark';
  const iconPath = resolveAppIconPath();
  const appIcon = iconPath ? nativeImage.createFromPath(iconPath) : undefined;

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 960,
    minHeight: 660,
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
    mainWindow?.show();

    // Only auto-check on startup when the user explicitly enabled autoUpdate in Settings
    if (app.isPackaged && saved?.settings?.autoUpdate === true) {
      setTimeout(() => {
        void autoUpdater.checkForUpdates().catch((err) => {
          emitUpdateStatus({ status: 'error', message: formatUpdateError(err) });
        });
      }, 2500);
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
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

app.whenReady().then(() => {
  setupAutoUpdater();

  ipcMain.handle('tally:load-data', () => loadStoredData());
  ipcMain.handle('tally:save-data', (_event, data: unknown) => saveStoredData(data));
  ipcMain.handle('tally:get-data-path', () => getDataFilePath());
  ipcMain.handle('tally:get-app-version', () => app.getVersion());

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
    }
  });

  ipcMain.handle('tally:download-and-install-update', async (): Promise<boolean> => {
    if (!app.isPackaged) return false;
    try {
      restartAfterDownload = true;
      emitUpdateStatus({
        status: 'downloading',
        version: currentUpdateState.version,
        percent: 0,
        message: 'Starting update download...',
      });
      await autoUpdater.downloadUpdate();
      return true;
    } catch (err) {
      restartAfterDownload = false;
      emitUpdateStatus({
        status: 'error',
        message: formatUpdateError(err),
      });
      return false;
    }
  });

  ipcMain.handle('tally:quit-and-install', () => {
    if (app.isPackaged) {
      autoUpdater.quitAndInstall(true, true);
    }
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
