import { contextBridge, ipcRenderer } from 'electron';

export interface Settings {
  scale: number;
  alwaysOnTop: boolean;
  animationEnabled: boolean;
  idleAnimationFrequency: number;
  lastWindowPosition: { x: number; y: number } | null;
}

contextBridge.exposeInMainWorld('cocoAPI', {
  getSettings: (): Promise<Settings> => ipcRenderer.invoke('get-settings'),
  saveSettings: (s: Partial<Settings>): Promise<Settings> =>
    ipcRenderer.invoke('save-settings', s),
  saveWindowPosition: (): Promise<void> => ipcRenderer.invoke('save-window-position'),
  setWindowSize: (scale: number): Promise<void> => ipcRenderer.invoke('set-window-size', scale),
  toggleAlwaysOnTop: (onTop: boolean): Promise<void> =>
    ipcRenderer.invoke('toggle-always-on-top', onTop),
});
