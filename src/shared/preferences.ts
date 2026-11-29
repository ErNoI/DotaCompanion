import { TIMINGS } from './timings';

export interface VoicePreferences {
  /** Turns every announcement on or off. */
  enabled: boolean;
  /** 0–1. */
  volume: number;
  /** Ids from VOICE_ITEMS that are muted. */
  muted: string[];
}

export interface Preferences {
  /** When true, mouse clicks go through the overlay to the game. */
  clickThrough: boolean;
  voice: VoicePreferences;
}

export const DEFAULT_PREFERENCES: Preferences = {
  clickThrough: false,
  voice: { enabled: true, volume: 0.8, muted: [] },
};

/** Everything that can be announced, in the order the settings list shows them. */
export const VOICE_ITEMS: ReadonlyArray<{ id: string; label: string }> = [
  ...TIMINGS.map(({ id, label }) => ({ id, label })),
  { id: 'roshan', label: 'Roshan respawn window' },
  { id: 'aegis', label: 'Aegis expiring' },
];

/** Fills in missing fields, e.g. from a settings file written by an older version. */
export function withDefaults(
  saved: Partial<Preferences> | undefined,
): Preferences {
  return {
    ...DEFAULT_PREFERENCES,
    ...saved,
    voice: { ...DEFAULT_PREFERENCES.voice, ...saved?.voice },
  };
}
