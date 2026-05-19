import * as fs from 'fs';
import * as path from 'path';
import { app } from 'electron';

export interface Settings {
  scale: number;
  alwaysOnTop: boolean;
  animationEnabled: boolean;
  idleAnimationFrequency: number; // 1-10, higher = more frequent
  lastWindowPosition: { x: number; y: number } | null;
}

const defaultSettings: Settings = {
  scale: 1.0,
  alwaysOnTop: true,
  animationEnabled: true,
  idleAnimationFrequency: 5,
  lastWindowPosition: null,
};

let _settingsPath: string | null = null;

function getSettingsPath(): string {
  if (!_settingsPath) {
    _settingsPath = path.join(app.getPath('userData'), 'coco-settings.json');
  }
  return _settingsPath;
}

export function loadSettings(): Settings {
  try {
    const p = getSettingsPath();
    if (fs.existsSync(p)) {
      const data = fs.readFileSync(p, 'utf-8');
      return { ...defaultSettings, ...JSON.parse(data) };
    }
  } catch {
    // corrupted file, use defaults
  }
  return { ...defaultSettings };
}

export function saveSettings(s: Settings): void {
  try {
    const p = getSettingsPath();
    const dir = path.dirname(p);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(p, JSON.stringify(s, null, 2), 'utf-8');
  } catch {
    // silently fail
  }
}
