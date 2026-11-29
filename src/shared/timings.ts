/**
 * Game timings. All times are game-clock seconds (the clock you see in game,
 * which is negative before the horn).
 *
 * Values are for patch 7.42a. They came from a fan guide that cites the patch
 * notes (senseos.gg objective timers, checked 2026-11-29); Valve's own patch
 * page couldn't be fetched to confirm them. Check them after each patch.
 * This file is the only place timings live.
 */

export const TIMINGS_PATCH = '7.42a';

export type Schedule =
  | { kind: 'recurring'; first: number; interval: number; until?: number }
  | { kind: 'once'; at: number };

export type TimingCategory = 'rune' | 'objective' | 'jungle' | 'items';

export interface TimingDef {
  id: string;
  label: string;
  category: TimingCategory;
  schedule: Schedule;
  /** How many seconds before the event it counts as "soon". */
  leadSeconds: number;
}

const min = (m: number, s = 0) => m * 60 + s;

export const TIMINGS: readonly TimingDef[] = [
  {
    id: 'bounty',
    label: 'Bounty runes',
    category: 'rune',
    schedule: { kind: 'recurring', first: 0, interval: min(4) },
    leadSeconds: 30,
  },
  {
    id: 'water',
    label: 'Water runes',
    category: 'rune',
    schedule: {
      kind: 'recurring',
      first: min(2),
      interval: min(2),
      until: min(4),
    },
    leadSeconds: 20,
  },
  {
    id: 'power',
    label: 'Power rune',
    category: 'rune',
    schedule: { kind: 'recurring', first: min(6), interval: min(2) },
    leadSeconds: 20,
  },
  {
    id: 'wisdom',
    label: 'Shrines of Wisdom',
    category: 'rune',
    schedule: { kind: 'recurring', first: min(7), interval: min(7) },
    leadSeconds: 45,
  },
  {
    id: 'lotus',
    label: 'Healing Lotus',
    category: 'rune',
    schedule: { kind: 'recurring', first: min(3), interval: min(3) },
    leadSeconds: 20,
  },
  {
    // Camps respawn every minute from 1:00. Pull at about x:53 to stack.
    id: 'stack',
    label: 'Stack camps',
    category: 'jungle',
    schedule: { kind: 'recurring', first: min(1, -7), interval: min(1) },
    leadSeconds: 10,
  },
  {
    id: 'tormentor',
    label: 'Tormentors spawn',
    category: 'objective',
    schedule: { kind: 'once', at: min(15) },
    leadSeconds: 60,
  },
  {
    id: 'neutral-t2',
    label: 'Neutral items tier 2',
    category: 'items',
    schedule: { kind: 'once', at: min(15) },
    leadSeconds: 30,
  },
  {
    id: 'neutral-t3',
    label: 'Neutral items tier 3',
    category: 'items',
    schedule: { kind: 'once', at: min(30) },
    leadSeconds: 30,
  },
  {
    id: 'neutral-t4',
    label: 'Neutral items tier 4',
    category: 'items',
    schedule: { kind: 'once', at: min(50) },
    leadSeconds: 30,
  },
  {
    id: 'madstone-cap',
    label: 'Madstone cap removed',
    category: 'items',
    schedule: { kind: 'once', at: min(65) },
    leadSeconds: 30,
  },
];

/** When each neutral item tier unlocks (7.42: tier 1 from the start, then 15, 30 and 50 min). */
export const NEUTRAL_TIER_TIMES: readonly number[] = [
  0,
  min(15),
  min(30),
  min(50),
];

/** Roshan respawns 8–11 min after death. Since 7.42 the base drops 1 min per kill, down to 5 min. */
export const ROSHAN = {
  baseMinRespawn: min(8),
  windowLength: min(3),
  reductionPerKill: min(1),
  floorMinRespawn: min(5),
  aegisDuration: min(5),
} as const;

/** Day and night swap every 5 minutes from 0:00. This is an assumption, not taken from the patch notes. */
export const DAY_NIGHT_CYCLE = min(5);
