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
  /** Items on the right and notifications on the left, instead of the other way round. */
  mirrored: boolean;
  /** Shows timer icons under the status bar. Voice reminders play either way. */
  showNotifications: boolean;
  /** Shows reminders to carry observer wards, sentry wards and smoke. Off for core roles. */
  supportMode: boolean;
  /** Shows the last-hit target number. */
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
  /**
   * Saved setups, one per role. The fields listed in PROFILE_KEYS above are
   * always a copy of the active profile's values; changing them saves into it.
   */
  profiles: Profile[];
  activeProfileId: string;
}

/** Settings that belong to a profile. Icon size, voice and locking are shared. */
export const PROFILE_KEYS = [
  'supportMode',
  'lastHitPace',
  'lastHitGoal',
  'hiddenTimers',
  'reminderSeconds',
  'stopAfterMinutes',
] as const;

export type ProfileSettings = Pick<Preferences, (typeof PROFILE_KEYS)[number]>;

export interface Profile extends ProfileSettings {
  id: string;
  name: string;
}

export const MAX_PROFILES = 8;
export const PROFILE_NAME_MAX_LENGTH = 24;

const CORE_SETTINGS: ProfileSettings = {
  supportMode: false,
  lastHitPace: true,
  lastHitGoal: 50,
  hiddenTimers: [],
  reminderSeconds: {},
  stopAfterMinutes: {},
};

const SUPPORT_SETTINGS: ProfileSettings = {
  ...CORE_SETTINGS,
  supportMode: true,
  lastHitPace: false,
};

/** The two profiles everyone starts with. */
export const DEFAULT_PROFILES: readonly Profile[] = [
  { id: 'core', name: 'Core', ...CORE_SETTINGS },
  { id: 'support', name: 'Support', ...SUPPORT_SETTINGS },
];

export const DEFAULT_PREFERENCES: Preferences = {
  clickThrough: false,
  tileSize: 'medium',
  mirrored: false,
  showNotifications: true,
  ...CORE_SETTINGS,
  voice: { enabled: true, volume: 0.8 },
  profiles: [...DEFAULT_PROFILES],
  activeProfileId: 'core',
};

/** Changes sent from the window. `voice` can be partial. */
export type PreferencesPatch = Partial<Omit<Preferences, 'voice'>> & {
  voice?: Partial<VoicePreferences>;
};

/** Just the profile fields of a profile or of the preferences. */
export function profileSettings(source: ProfileSettings): ProfileSettings {
  return {
    supportMode: source.supportMode,
    lastHitPace: source.lastHitPace,
    lastHitGoal: source.lastHitGoal,
    hiddenTimers: source.hiddenTimers,
    reminderSeconds: source.reminderSeconds,
    stopAfterMinutes: source.stopAfterMinutes,
  };
}

/**
 * Applies a change and keeps the active profile in step:
 * - changing a profile setting saves it into the active profile;
 * - switching profile (or deleting the active one) loads that profile's settings.
 */
export function applyPreferencesPatch(
  current: Preferences,
  patch: PreferencesPatch,
): Preferences {
  const merged: Preferences = {
    ...current,
    ...patch,
    voice: { ...current.voice, ...patch.voice },
  };
  // Never end up with no profiles.
  const profiles =
    merged.profiles.length > 0 ? merged.profiles : current.profiles;
  const active =
    profiles.find((p) => p.id === merged.activeProfileId) ?? profiles[0];

  if (PROFILE_KEYS.some((key) => key in patch)) {
    const saved: Profile = { ...active, ...profileSettings(merged) };
    return {
      ...merged,
      profiles: profiles.map((p) => (p.id === active.id ? saved : p)),
      activeProfileId: active.id,
    };
  }
  return {
    ...merged,
    ...profileSettings(active),
    profiles,
    activeProfileId: active.id,
  };
}

/** A patch that adds a profile with the current settings and switches to it. */
export function addProfilePatch(
  current: Preferences,
  name: string,
): PreferencesPatch {
  const id = `p${Date.now().toString(36)}`;
  return {
    profiles: [
      ...current.profiles,
      {
        id,
        name: cleanProfileName(name, 'New profile'),
        ...profileSettings(current),
      },
    ],
    activeProfileId: id,
  };
}

export function renameProfilePatch(
  current: Preferences,
  id: string,
  name: string,
): PreferencesPatch {
  return {
    profiles: current.profiles.map((p) =>
      p.id === id ? { ...p, name: cleanProfileName(name, p.name) } : p,
    ),
  };
}

/** Removes a profile. The last one can't be removed. */
export function deleteProfilePatch(
  current: Preferences,
  id: string,
): PreferencesPatch {
  if (current.profiles.length <= 1) return {};
  return { profiles: current.profiles.filter((p) => p.id !== id) };
}

export function cleanProfileName(name: string, fallback: string): string {
  const trimmed = name.trim().slice(0, PROFILE_NAME_MAX_LENGTH);
  return trimmed || fallback;
}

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

/** Fills in missing profile fields. */
function settingsWithDefaults(
  saved: Partial<ProfileSettings> | undefined,
  fallback: ProfileSettings,
): ProfileSettings {
  return {
    supportMode: saved?.supportMode ?? fallback.supportMode,
    lastHitPace: saved?.lastHitPace ?? fallback.lastHitPace,
    lastHitGoal:
      typeof saved?.lastHitGoal === 'number'
        ? clampLastHitGoal(saved.lastHitGoal)
        : fallback.lastHitGoal,
    hiddenTimers: saved?.hiddenTimers ?? fallback.hiddenTimers,
    reminderSeconds: saved?.reminderSeconds ?? fallback.reminderSeconds,
    stopAfterMinutes: saved?.stopAfterMinutes ?? fallback.stopAfterMinutes,
  };
}

/**
 * Before profiles there was one set of settings with a support switch. It
 * becomes a Core and a Support profile with the same timers, and the one
 * matching the old switch is active.
 */
function profilesFromOlderVersion(settings: ProfileSettings): {
  profiles: Profile[];
  activeProfileId: string;
} {
  return {
    profiles: [
      { id: 'core', name: 'Core', ...settings, supportMode: false },
      {
        id: 'support',
        name: 'Support',
        ...settings,
        supportMode: true,
        lastHitPace: false,
      },
    ],
    activeProfileId: settings.supportMode ? 'support' : 'core',
  };
}

/** Fills in missing fields and carries over settings from older versions. */
export function withDefaults(saved: SavedPreferences | undefined): Preferences {
  const { muted, ...voice } = saved?.voice ?? {};

  const savedProfiles = Array.isArray(saved?.profiles)
    ? saved.profiles
        .filter((p) => p && typeof p.id === 'string')
        .map(
          (p): Profile => ({
            id: p.id,
            name: cleanProfileName(String(p.name ?? ''), 'Profile'),
            ...settingsWithDefaults(p, CORE_SETTINGS),
          }),
        )
    : [];

  const { profiles, activeProfileId } =
    savedProfiles.length > 0
      ? {
          profiles: savedProfiles,
          activeProfileId:
            savedProfiles.find((p) => p.id === saved?.activeProfileId)?.id ??
            savedProfiles[0].id,
        }
      : saved
        ? profilesFromOlderVersion(
            settingsWithDefaults(
              { ...saved, hiddenTimers: saved.hiddenTimers ?? muted },
              CORE_SETTINGS,
            ),
          )
        : { profiles: [...DEFAULT_PROFILES], activeProfileId: 'core' };

  const active = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];

  return {
    clickThrough: saved?.clickThrough ?? DEFAULT_PREFERENCES.clickThrough,
    // Ignores sizes this version doesn't know, e.g. after a downgrade.
    tileSize: TILE_SIZES.includes(saved?.tileSize as TileSize)
      ? (saved?.tileSize as TileSize)
      : DEFAULT_PREFERENCES.tileSize,
    mirrored: saved?.mirrored === true,
    showNotifications:
      saved?.showNotifications ?? DEFAULT_PREFERENCES.showNotifications,
    ...profileSettings(active),
    voice: { ...DEFAULT_PREFERENCES.voice, ...voice },
    profiles,
    activeProfileId: active.id,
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
