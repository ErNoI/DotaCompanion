import { TIMINGS } from './timings';

export interface VoicePreferences {
  /** Turns every announcement on or off. */
  enabled: boolean;
  /** 0–1. */
  volume: number;
}

export interface Preferences {
  /** When true, mouse clicks go through the overlay to the game. */
  clickThrough: boolean;
  /** Timer ids (from TIMER_ITEMS) turned off: no bar and no voice line. */
  hiddenTimers: string[];
  voice: VoicePreferences;
}

export const DEFAULT_PREFERENCES: Preferences = {
  clickThrough: false,
  hiddenTimers: [],
  voice: { enabled: true, volume: 0.8 },
};

/** Every timer that can be turned off, in the order the settings list shows them. */
export const TIMER_ITEMS: ReadonlyArray<{ id: string; label: string }> = [
  ...TIMINGS.map(({ id, label }) => ({ id, label })),
  { id: 'roshan', label: 'Roshan respawn window' },
  { id: 'aegis', label: 'Aegis expiring (voice only)' },
  { id: 'tp', label: 'No TP scroll (every 30 s)' },
];

/** What older versions saved: the per-timer list was voice-only and lived under `voice.muted`. */
type SavedPreferences = Partial<Omit<Preferences, 'voice'>> & {
  voice?: Partial<VoicePreferences> & { muted?: string[] };
};

/** Fills in missing fields and carries over settings from older versions. */
export function withDefaults(saved: SavedPreferences | undefined): Preferences {
  const { muted, ...voice } = saved?.voice ?? {};
  return {
    clickThrough: saved?.clickThrough ?? DEFAULT_PREFERENCES.clickThrough,
    hiddenTimers: saved?.hiddenTimers ?? muted ?? [],
    voice: { ...DEFAULT_PREFERENCES.voice, ...voice },
  };
}
