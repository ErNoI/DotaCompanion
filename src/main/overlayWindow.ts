import { BrowserWindow, screen } from 'electron';
import path from 'node:path';
import type { SettingsStore, WindowBounds } from './settings';

const DEFAULT_SIZE = { width: 300, height: 480 };

function isVisibleOnSomeDisplay(bounds: WindowBounds): boolean {
  return screen.getAllDisplays().some(({ workArea: a }) => {
    const overlapX =
      Math.min(bounds.x + bounds.width, a.x + a.width) -
      Math.max(bounds.x, a.x);
    const overlapY =
      Math.min(bounds.y + bounds.height, a.y + a.height) -
      Math.max(bounds.y, a.y);
    return overlapX >= 80 && overlapY >= 40;
  });
}

/**
 * A frameless, transparent window that stays on top. It only shows over Dota
 * when Dota runs in borderless windowed mode, not exclusive fullscreen.
 */
export function createOverlayWindow(settings: SettingsStore): BrowserWindow {
  const saved = settings.get().windowBounds;
  const position =
    saved && isVisibleOnSomeDisplay(saved) ? { x: saved.x, y: saved.y } : {};

  const win = new BrowserWindow({
    ...DEFAULT_SIZE,
    ...position,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    title: 'DotaCompanion',
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });
  // 'screen-saver' keeps the window above a borderless fullscreen game.
  win.setAlwaysOnTop(true, 'screen-saver');

  let saveTimer: NodeJS.Timeout | undefined;
  win.on('moved', () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (!win.isDestroyed())
        settings.update({ windowBounds: win.getBounds() });
    }, 300);
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    void win.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    void win.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }
  return win;
}
