import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('tallyAPI', {
  loadData: () => ipcRenderer.invoke('tally:load-data'),
  saveData: (data: unknown) => ipcRenderer.invoke('tally:save-data', data),
  getDataPath: () => ipcRenderer.invoke('tally:get-data-path'),
  getAppVersion: () => ipcRenderer.invoke('tally:get-app-version'),
  checkForUpdates: () => ipcRenderer.invoke('tally:check-for-updates'),
  downloadAndInstallUpdate: () => ipcRenderer.invoke('tally:download-and-install-update'),
  quitAndInstall: () => ipcRenderer.invoke('tally:quit-and-install'),
  onUpdateStatus: (callback: (state: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: unknown) => {
      callback(state);
    };
    ipcRenderer.on('tally:update-status', listener);
    return () => {
      ipcRenderer.removeListener('tally:update-status', listener);
    };
  },
  showReminderPopup: (payload: unknown) => ipcRenderer.invoke('tally:show-reminder-popup', payload),
  onReminderAction: (callback: (payload: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: unknown) => {
      callback(payload);
    };
    ipcRenderer.on('tally:reminder-action', listener);
    return () => {
      ipcRenderer.removeListener('tally:reminder-action', listener);
    };
  },
  setLaunchAtStartup: (enabled: boolean) =>
    ipcRenderer.invoke('tally:set-launch-at-startup', enabled),
  onStartupChanged: (callback: (enabled: boolean) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, enabled: boolean) => {
      callback(enabled);
    };
    ipcRenderer.on('tally:startup-changed', listener);
    return () => {
      ipcRenderer.removeListener('tally:startup-changed', listener);
    };
  },
  setZoomFactor: (factor: number) => ipcRenderer.invoke('tally:set-zoom-factor', factor),
  platform: process.platform,
});
