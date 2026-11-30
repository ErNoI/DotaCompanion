import type { GameSnapshot } from './gameTracker';
import type { Preferences } from './preferences';

export const IPC = {
  getState: 'app:get-state',
  stateChanged: 'app:state-changed',
  installGsiAuto: 'gsi:install-auto',
  installGsiManual: 'gsi:install-manual',
  windowMinimize: 'window:minimize',
  windowClose: 'window:close',
  setPreferences: 'prefs:set',
} as const;

export interface AppState {
  server:
    | { status: 'starting'; port: number }
    | { status: 'listening'; port: number }
    | { status: 'error'; port: number; message: string };
  gsiConfig:
    | { status: 'unknown' }
    /** `installDir` is the "dota 2 beta" folder the app found, or null if it found none. */
    | { status: 'missing'; installDir: string | null }
    /** The file exists but has a different port or token, so Dota posts to the wrong place. */
    | { status: 'outdated'; path: string; installDir: string }
    | { status: 'installed'; path: string };
  /** Whether Dota is sending data. Changes to stale after a minute with no data. */
  connection: 'waiting' | 'connected' | 'stale';
  game: GameSnapshot | null;
  preferences: Preferences;
  overlay: {
    /** Global shortcut that toggles click-through, e.g. "Ctrl+Shift+D". */
    hotkey: string;
    /** False if another app already uses the shortcut. Locking is disabled then, so you can't get stuck. */
    hotkeyRegistered: boolean;
    /** Global shortcut that mutes or unmutes all voice reminders. */
    muteHotkey: string;
    muteHotkeyRegistered: boolean;
  };
}

export type PreferencesPatch = Partial<Omit<Preferences, 'voice'>> & {
  voice?: Partial<Preferences['voice']>;
};

export type InstallResult =
  | { status: 'installed'; path: string }
  | { status: 'cancelled' }
  | { status: 'not-found' }
  | { status: 'error'; message: string };

/** The API the preload script exposes to the renderer as `window.dotaCompanion`. */
export interface DotaCompanionApi {
  getState(): Promise<AppState>;
  /** Returns a function that removes the listener. */
  onStateChanged(listener: (state: AppState) => void): () => void;
  installGsiAuto(): Promise<InstallResult>;
  installGsiManual(): Promise<InstallResult>;
  minimizeWindow(): void;
  closeWindow(): void;
  setPreferences(patch: PreferencesPatch): Promise<void>;
}
