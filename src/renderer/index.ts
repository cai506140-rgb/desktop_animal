import { CocoApp } from './app';

if (!window.cocoAPI) {
  const browserSettings = {
    scale: 1,
    alwaysOnTop: true,
    animationEnabled: true,
    idleAnimationFrequency: 5,
    lastWindowPosition: null,
  };

  window.cocoAPI = {
    getSettings: async () => browserSettings,
    saveSettings: async (settings) => {
      Object.assign(browserSettings, settings);
      return browserSettings;
    },
    saveWindowPosition: async () => {},
    setWindowSize: async () => {},
    toggleAlwaysOnTop: async (alwaysOnTop) => {
      browserSettings.alwaysOnTop = alwaysOnTop;
    },
  };
}

const app = new CocoApp();
app.init();
