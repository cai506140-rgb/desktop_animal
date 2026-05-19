import { app, BrowserWindow, screen, ipcMain } from 'electron';
import * as path from 'path';
import { loadSettings, saveSettings, Settings } from './settings';

let mainWindow: BrowserWindow | null = null;
let settings: Settings;
let isQuitting = false;

function registerIpcHandlers() {
  ipcMain.handle('get-settings', () => settings);

  ipcMain.handle('save-settings', (_event, newSettings: Partial<Settings>) => {
    Object.assign(settings, newSettings);
    saveSettings(settings);
    applySettings(settings);
    return settings;
  });

  ipcMain.handle('save-window-position', () => {
    saveWindowPosition();
  });

  ipcMain.handle('set-window-size', (_event, scale: number) => {
    if (!mainWindow) return;
    settings.scale = scale;
    saveSettings(settings);
    const bounds = mainWindow.getBounds();
    mainWindow.setBounds({
      x: bounds.x,
      y: bounds.y,
      width: Math.round(280 * scale),
      height: Math.round(280 * scale),
    });
  });

  ipcMain.handle('toggle-always-on-top', (_event, onTop: boolean) => {
    if (!mainWindow) return;
    settings.alwaysOnTop = onTop;
    saveSettings(settings);
    mainWindow.setAlwaysOnTop(onTop, 'screen-saver');
  });
}

function createWindow() {
  registerIpcHandlers();

  settings = loadSettings();

  const { x, y } = getSavedPosition(settings);

  mainWindow = new BrowserWindow({
    width: Math.round(280 * settings.scale),
    height: Math.round(280 * settings.scale),
    x,
    y,
    frame: false,
    transparent: true,
    alwaysOnTop: settings.alwaysOnTop,
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');

  const rendererPath = path.join(__dirname, '..', 'renderer', 'index.html');
  mainWindow.loadFile(rendererPath);

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function getSavedPosition(s: Settings): { x: number; y: number } {
  if (s.lastWindowPosition && s.lastWindowPosition.x !== undefined) {
    return s.lastWindowPosition;
  }
  const display = screen.getPrimaryDisplay();
  const { width, height } = display.workAreaSize;
  return {
    x: width - 300,
    y: height - 300,
  };
}

function saveWindowPosition() {
  if (!mainWindow) return;
  const bounds = mainWindow.getBounds();
  settings.lastWindowPosition = { x: bounds.x, y: bounds.y };
  saveSettings(settings);
}

function applySettings(s: Settings) {
  if (!mainWindow) return;
  mainWindow.setAlwaysOnTop(s.alwaysOnTop, 'screen-saver');
  const bounds = mainWindow.getBounds();
  mainWindow.setBounds({
    x: bounds.x,
    y: bounds.y,
    width: Math.round(280 * s.scale),
    height: Math.round(280 * s.scale),
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  isQuitting = true;
  saveWindowPosition();
});

app.on('activate', () => {
  if (!mainWindow) createWindow();
  else mainWindow.show();
});
