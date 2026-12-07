import { TIMINGS } from './timings';

export interface VoicePreferences {
  /** Turns every announcement on or off. */
  enabled: boolean;
  /** 0–1. */
  volume: number;
}

/** Icon size presets. Each sets both the notification and the item slot size. */
export const TILE_SIZES = ['small', 'medium', 'large'] as const;
export type TileSize = (typeof TILE_SIZES)[number];

export interface Preferences {
  /** When true, mouse clicks go through the overlay to the game. */
  clickThrough: boolean;
  /** How big the icons are. */
  tileSize: TileSize;
  /** Shows reminders to carry observer wards, sentry wards and smoke. Off for core roles. */
  supportMode: boolean;
  /** Shows the last-hit pace tile (hidden in support mode). */
  lastHitPace: boolean;
  /** Last hits the player aims to have by 10:00. The pace keeps this rate all game. */
  lastHitGoal: number;
  /** Timer ids (from TIMER_ITEMS) turned off: no bar and no voice line. */
  hiddenTimers: string[];
  /**
   * Per-timer reminder times the user changed, in seconds. For most timers
   * it's how long before the event the reminder plays; for the TP reminder
   * it's the repeat interval. Timers not listed use their default.
   */
  reminderSeconds: Record<string, number>;
  /**
   * Per-timer game minute after which the timer goes quiet (no icon, no
   * voice line), where the user changed it. null means "all game", which
   * overrides a default stop time. Timers not listed use their default.
   */
  stopAfterMinutes: Record<string, number | null>;
  voice: VoicePreferences;
}

export const DEFAULT_PREFERENCES: Preferences = {
  clickThrough: false,
  tileSize: 'medium',
  supportMode: false,
  lastHitPace: true,
  lastHitGoal: 50,
  hiddenTimers: [],
  reminderSeconds: {},
  stopAfterMinutes: {},
  voice: { enabled: true, volume: 0.8 },
};

export interface TimerItem {
  id: string;
  label: string;
  /** 'before': remind N seconds before the event. 'every': repeat every N seconds. */
  reminder: 'before' | 'every';
  defaultSeconds: number;
  /** Game minute the timer stops at out of the box, or null to run all game. */
  defaultStopAfter: number | null;
  /** False for timers that happen once or end on their own, where a stop time means nothing. */
  canStop: boolean;
}

/**
 * The out-of-the-box setup new players start with. Timers not listed remind
 * at their lead time from timings.ts and run all game (Roshan, Tormentors).
 */
const STARTING_SETUP: Readonly<
  Record<string, { seconds?: number; stopAfter?: number }>
> = {
  bounty: { seconds: 20, stopAfter: 10 },
  power: { seconds: 20, stopAfter: 15 },
  // Water runes end at 4:00 on their own, so they need no stop time.
  water: { seconds: 20 },
  lotus: { seconds: 20, stopAfter: 10 },
  wisdom: { seconds: 30, stopAfter: 30 },
};

/** Every timer the user can configure, in the order the settings list shows them. */
export const TIMER_ITEMS: readonly TimerItem[] = [
  ...TIMINGS.map(({ id, label, leadSeconds, schedule }): TimerItem => {
    const canStop =
      schedule.kind === 'recurring' && schedule.until === undefined;
    return {
      id,
      label,
      reminder: 'before',
      defaultSeconds: STARTING_SETUP[id]?.seconds ?? leadSeconds,
      defaultStopAfter: canStop
        ? (STARTING_SETUP[id]?.stopAfter ?? null)
        : null,
      canStop,
    };
  }),
  {
    id: 'roshan',
    label: 'Roshan respawn window',
    reminder: 'before',
    defaultSeconds: 10,
    defaultStopAfter: null,
    canStop: true,
  },
  {
    id: 'aegis',
    label: 'Aegis expiring (voice only)',
    reminder: 'before',
    defaultSeconds: 30,
    defaultStopAfter: null,
    canStop: true,
  },
  {
    id: 'tp',
    label: 'No TP scroll',
    reminder: 'every',
    defaultSeconds: 30,
    defaultStopAfter: null,
    canStop: true,
  },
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

/** Allowed range for "stop after" minutes. */
export const STOP_AFTER_LIMITS = { min: 1, max: 120 } as const;

export function clampStopAfterMinutes(value: number): number {
  return Math.min(
    STOP_AFTER_LIMITS.max,
    Math.max(STOP_AFTER_LIMITS.min, Math.round(value)),
  );
}

const DEFAULT_STOP_AFTER = new Map(
  TIMER_ITEMS.map((item) => [item.id, item.defaultStopAfter]),
);

/** The stop minute for a timer: the user's choice, or its default. null means all game. */
export function stopAfterFor(
  id: string,
  overrides: Readonly<Record<string, number | null>>,
): number | null {
  const chosen = overrides[id];
  return chosen !== undefined ? chosen : (DEFAULT_STOP_AFTER.get(id) ?? null);
}

/**
 * Whether a timer has gone quiet for an event at game second `at`. An event
 * exactly on the limit still counts, so "stop after 10 min" keeps the 10:00 rune.
 */
export function isStopped(
  id: string,
  at: number,
  stopAfterMinutes: Readonly<Record<string, number | null>>,
): boolean {
  const limit = stopAfterFor(id, stopAfterMinutes);
  return limit !== null && at > limit * 60;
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
    // Ignores sizes this version doesn't know, e.g. after a downgrade.
    tileSize: TILE_SIZES.includes(saved?.tileSize as TileSize)
      ? (saved?.tileSize as TileSize)
      : DEFAULT_PREFERENCES.tileSize,
    supportMode: saved?.supportMode ?? DEFAULT_PREFERENCES.supportMode,
    lastHitPace: saved?.lastHitPace ?? DEFAULT_PREFERENCES.lastHitPace,
    lastHitGoal:
      typeof saved?.lastHitGoal === 'number'
        ? clampLastHitGoal(saved.lastHitGoal)
        : DEFAULT_PREFERENCES.lastHitGoal,
    hiddenTimers: saved?.hiddenTimers ?? muted ?? [],
    reminderSeconds: saved?.reminderSeconds ?? {},
    stopAfterMinutes: saved?.stopAfterMinutes ?? {},
    voice: { ...DEFAULT_PREFERENCES.voice, ...voice },
  };
}

/** Allowed range for the last-hit goal (last hits by 10:00). */
export const LAST_HIT_GOAL_LIMITS = { min: 10, max: 150 } as const;

export function clampLastHitGoal(value: number): number {
  return Math.min(
    LAST_HIT_GOAL_LIMITS.max,
    Math.max(LAST_HIT_GOAL_LIMITS.min, Math.round(value)),
  );
}
