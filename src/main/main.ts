import { app, BrowserWindow, dialog, globalShortcut, ipcMain } from 'electron';
import started from 'electron-squirrel-startup';
import { updateElectronApp, UpdateSourceType } from 'update-electron-app';
import { GameTracker } from '../shared/gameTracker';
import {
  IPC,
  type AppState,
  type InstallResult,
  type PreferencesPatch,
} from '../shared/ipc';
import { DEFAULT_PREFERENCES, withDefaults } from '../shared/preferences';
import { GsiServer } from './gsiServer';
import {
  checkGsiConfig,
  findDotaGameDir,
  gsiDirFor,
  isDotaGsiDir,
  resolvePickedFolder,
  writeGsiConfig,
} from './gsiConfig';
import { createOverlayWindow } from './overlayWindow';
import { SettingsStore } from './settings';

/** Fixed so the cfg stays valid between runs. Uncommon, so it's unlikely to clash with dev servers. */
const GSI_PORT = 53000;
/** Dota sends a heartbeat every 30 s even when nothing changes. */
const STALE_AFTER_MS = 60_000;
/** Toggles click-through. It works while Dota has focus, because it's registered system-wide. */
const CLICK_THROUGH_HOTKEY = 'Ctrl+Shift+D';
/** Mutes or unmutes all voice reminders, for when they get too much mid-game. */
const MUTE_HOTKEY = 'Ctrl+Shift+M';

// Squirrel runs the app on install/uninstall to create shortcuts. Quit after that.
if (started) app.quit();

// Two copies would fight over the GSI port.
const isOnlyCopy = app.requestSingleInstanceLock();
if (!isOnlyCopy) app.quit();

// Looks for newer versions in the GitHub releases, through Electron's free
// update service. Only the installed app checks (not `npm start`). An update
// downloads in the background and is used from the next start, with no
// "Restart now?" dialog, so nothing pops up in the middle of a match.
if (!started && isOnlyCopy) {
  updateElectronApp({
    updateSource: {
      type: UpdateSourceType.ElectronPublicUpdateService,
      repo: 'ErNoI/DotaCompanion',
    },
    updateInterval: '1 hour',
    notifyUser: false,
  });
}

let window: BrowserWindow | null = null;
let settings: SettingsStore;
let server: GsiServer;
const tracker = new GameTracker();
let lastPayloadAt = 0;

const state: AppState = {
  server: { status: 'starting', port: GSI_PORT },
  gsiConfig: { status: 'unknown' },
  connection: 'waiting',
  game: null,
  preferences: DEFAULT_PREFERENCES,
  overlay: {
    hotkey: CLICK_THROUGH_HOTKEY,
    hotkeyRegistered: false,
    muteHotkey: MUTE_HOTKEY,
    muteHotkeyRegistered: false,
  },
};

function broadcast(): void {
  if (window && !window.isDestroyed()) {
    window.webContents.send(IPC.stateChanged, state);
  }
}

function applyClickThrough(): void {
  if (!window || window.isDestroyed()) return;
  const on = state.preferences.clickThrough;
  window.setIgnoreMouseEvents(on);
  // Not focusable while locked, so clicking the game never moves focus to the overlay.
  window.setFocusable(!on);
  if (on) window.blur();
}

function setPreferences(patch: PreferencesPatch): void {
  const current = state.preferences;
  let next = {
    ...current,
    ...patch,
    voice: { ...current.voice, ...patch.voice },
  };
  // Without the hotkey there would be no way to unlock, so don't lock.
  if (next.clickThrough && !state.overlay.hotkeyRegistered) {
    next = { ...next, clickThrough: false };
  }
  state.preferences = next;
  settings.update({ preferences: next });
  applyClickThrough();
  broadcast();
}

function registerHotkey(): void {
  const ok = globalShortcut.register(CLICK_THROUGH_HOTKEY, () => {
    setPreferences({ clickThrough: !state.preferences.clickThrough });
  });
  const muteOk = globalShortcut.register(MUTE_HOTKEY, () => {
    setPreferences({ voice: { enabled: !state.preferences.voice.enabled } });
  });
  state.overlay = {
    hotkey: CLICK_THROUGH_HOTKEY,
    hotkeyRegistered: ok,
    muteHotkey: MUTE_HOTKEY,
    muteHotkeyRegistered: muteOk,
  };
  if (!ok) console.warn(`[overlay] could not register ${CLICK_THROUGH_HOTKEY}`);
  if (!muteOk) console.warn(`[overlay] could not register ${MUTE_HOTKEY}`);
}

function configOptions() {
  return { port: GSI_PORT, token: settings.get().gsiToken };
}

/** Where the cfg goes: the folder it was last installed to, if Dota is still there, or else a fresh search. */
async function targetGsiDir(): Promise<string | null> {
  const saved = settings.get().gsiDir;
  if (saved && isDotaGsiDir(saved)) return saved;
  const gameDir = await findDotaGameDir();
  return gameDir ? gsiDirFor(gameDir) : null;
}

async function refreshConfigStatus(): Promise<void> {
  const gsiDir = await targetGsiDir();
  state.gsiConfig = gsiDir
    ? checkGsiConfig(gsiDir, configOptions())
    : { status: 'missing', installDir: null };
  broadcast();
}

function install(gsiDir: string): InstallResult {
  try {
    const path = writeGsiConfig(gsiDir, configOptions());
    settings.update({ gsiDir });
    state.gsiConfig = { status: 'installed', path };
    broadcast();
    return { status: 'installed', path };
  } catch (err) {
    return {
      status: 'error',
      message: err instanceof Error ? err.message : String(err),
    };
  }
}

function registerIpc(): void {
  ipcMain.handle(IPC.getState, () => state);

  ipcMain.handle(IPC.installGsiAuto, async (): Promise<InstallResult> => {
    const gsiDir = await targetGsiDir();
    return gsiDir ? install(gsiDir) : { status: 'not-found' };
  });

  ipcMain.handle(IPC.installGsiManual, async (): Promise<InstallResult> => {
    const options = {
      title: 'Select your Dota 2 folder ("dota 2 beta")',
      properties: ['openDirectory' as const],
    };
    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options);
    if (result.canceled || result.filePaths.length === 0)
      return { status: 'cancelled' };

    const gsiDir = resolvePickedFolder(result.filePaths[0]);
    if (!gsiDir) {
      return {
        status: 'error',
        message:
          'That doesn\'t look like the Dota 2 folder. Try the folder called "dota 2 beta".',
      };
    }
    return install(gsiDir);
  });

  ipcMain.on(IPC.windowMinimize, () => window?.minimize());
  ipcMain.on(IPC.windowClose, () => window?.close());
  ipcMain.handle(IPC.setPreferences, (_event, patch: PreferencesPatch) =>
    setPreferences(patch),
  );
}

function startServer(): void {
  server = new GsiServer(configOptions());
  server.on('listening', () => {
    state.server = { status: 'listening', port: server.port };
    broadcast();
  });
  server.on('error', (err) => {
    state.server = { status: 'error', port: GSI_PORT, message: err.message };
    broadcast();
  });
  server.on('rejected', (reason) => {
    console.warn(`[gsi] rejected payload: ${reason}`);
  });
  server.on('payload', (payload) => {
    lastPayloadAt = Date.now();
    state.connection = 'connected';
    state.game = tracker.update(payload);
    broadcast();
  });
  server.start();

  setInterval(() => {
    if (
      state.connection === 'connected' &&
      Date.now() - lastPayloadAt > STALE_AFTER_MS
    ) {
      state.connection = 'stale';
      state.game = null;
      broadcast();
    }
  }, 5_000).unref();
}

app.on('second-instance', () => {
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.focus();
});

app.whenReady().then(() => {
  settings = new SettingsStore(app.getPath('userData'));
  state.preferences = withDefaults(settings.get().preferences);
  registerHotkey();
  if (!state.overlay.hotkeyRegistered) {
    state.preferences = { ...state.preferences, clickThrough: false };
  }
  registerIpc();
  startServer();
  window = createOverlayWindow(settings);
  window.on('closed', () => {
    window = null;
  });
  applyClickThrough();
  void refreshConfigStatus();
});

app.on('window-all-closed', () => app.quit());

app.on('will-quit', () => globalShortcut.unregisterAll());

app.on('before-quit', () => {
  void server?.stop();
});
