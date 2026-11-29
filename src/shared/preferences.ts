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
  /**
   * Per-timer reminder times the user changed, in seconds. For most timers
   * it's how long before the event the reminder plays; for the TP reminder
   * it's the repeat interval. Timers not listed use their default.
   */
  reminderSeconds: Record<string, number>;
  voice: VoicePreferences;
}

export const DEFAULT_PREFERENCES: Preferences = {
  clickThrough: false,
  hiddenTimers: [],
  reminderSeconds: {},
  voice: { enabled: true, volume: 0.8 },
};

export interface TimerItem {
  id: string;
  label: string;
  /** 'before': remind N seconds before the event. 'every': repeat every N seconds. */
  reminder: 'before' | 'every';
  defaultSeconds: number;
}

/** Every timer the user can configure, in the order the settings list shows them. */
export const TIMER_ITEMS: readonly TimerItem[] = [
  ...TIMINGS.map(
    ({ id, label, leadSeconds }): TimerItem => ({
      id,
      label,
      reminder: 'before',
      defaultSeconds: leadSeconds,
    }),
  ),
  {
    id: 'roshan',
    label: 'Roshan respawn window',
    reminder: 'before',
    defaultSeconds: 10,
  },
  {
    id: 'aegis',
    label: 'Aegis expiring (voice only)',
    reminder: 'before',
    defaultSeconds: 30,
  },
  { id: 'tp', label: 'No TP scroll', reminder: 'every', defaultSeconds: 30 },
];

/**
 * Allowed range for reminder times. The overlay only tracks events 150 s
 * ahead, so a "before" reminder can't be earlier than that.
 */
export const REMINDER_LIMITS = { min: 5, max: 120 } as const;

const DEFAULT_SECONDS = new Map(
  TIMER_ITEMS.map((item) => [item.id, item.defaultSeconds]),
);

/** The reminder time for a timer: the user's choice, or its default. */
export function reminderSecondsFor(
  id: string,
  overrides: Readonly<Record<string, number>>,
): number {
  return overrides[id] ?? DEFAULT_SECONDS.get(id) ?? 30;
}

export function clampReminderSeconds(value: number): number {
  return Math.min(
    REMINDER_LIMITS.max,
    Math.max(REMINDER_LIMITS.min, Math.round(value)),
  );
}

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
    reminderSeconds: saved?.reminderSeconds ?? {},
    voice: { ...DEFAULT_PREFERENCES.voice, ...voice },
  };
}
