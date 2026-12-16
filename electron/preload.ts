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
  platform: process.platform,
});
