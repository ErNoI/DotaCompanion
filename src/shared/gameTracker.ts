import type { GameStateName, GsiPayload } from './gsi';
import { DAY_NIGHT_CYCLE, NEUTRAL_TIER_TIMES } from './timings';
import {
  getUpcomingEvents,
  roshanWindow,
  type RoshanWindow,
  type UpcomingEvent,
} from './timerEngine';

export interface GameSnapshot {
  matchId: string | null;
  gameState: string | null;
  phaseText: string;
  inProgress: boolean;
  clockTime: number;
  paused: boolean;
  daytime: boolean;
  /** Clock second of the next day/night switch. Null before the horn. */
  nextDayNightSwitch: number | null;
  team: 'radiant' | 'dire' | null;
  heroName: string | null;
  items: {
    hasTeleport: boolean;
    /** Carrying observer wards (inventory or backpack, including the combined ward stack). */
    hasObserverWard: boolean;
    /** Carrying sentry wards, counted the same way as observers. */
    hasSentryWard: boolean;
    /** Carrying Smoke of Deceit (inventory or backpack). */
    hasSmoke: boolean;
    /** Seconds left on the TP scroll's cooldown. 0 when ready. */
    teleportCooldown: number;
    neutralSlotEmpty: boolean;
    neutralCooldown: number;
    /** Highest neutral item tier unlocked so far (1–4). */
    neutralTier: number;
    /** Seconds until the shop restocks observer wards. 0 means in stock. */
    wardRestockSeconds: number;
  };
  roshan: RoshanWindow | null;
  upcoming: UpcomingEvent[];
}

const PHASE_TEXT: Partial<Record<GameStateName, string>> = {
  DOTA_GAMERULES_STATE_WAIT_FOR_PLAYERS_TO_LOAD: 'Waiting for players',
  DOTA_GAMERULES_STATE_HERO_SELECTION: 'Pick your hero',
  DOTA_GAMERULES_STATE_STRATEGY_TIME: 'Buy items and pick a guide',
  DOTA_GAMERULES_STATE_TEAM_SHOWCASE: 'Team showcase',
  DOTA_GAMERULES_STATE_WAIT_FOR_MAP_TO_LOAD: 'Loading map',
  DOTA_GAMERULES_STATE_PRE_GAME: 'Get in position for bounty runes',
  DOTA_GAMERULES_STATE_GAME_IN_PROGRESS: 'Game in progress',
  DOTA_GAMERULES_STATE_POST_GAME: 'Game over',
};

/** Inventory (slot0–5) and backpack (slot6–8). */
const CARRIED_SLOTS = Array.from({ length: 9 }, (_, i) => `slot${i}`);

/** item_ward_dispenser is the combined stack you get when holding both observers and sentries. */
const OBSERVER_WARD_ITEMS = new Set([
  'item_ward_observer',
  'item_ward_dispenser',
]);

const SENTRY_WARD_ITEMS = new Set(['item_ward_sentry', 'item_ward_dispenser']);

const SMOKE_ITEMS = new Set(['item_smoke_of_deceit']);

const TIMER_STATES = new Set<string>([
  'DOTA_GAMERULES_STATE_PRE_GAME',
  'DOTA_GAMERULES_STATE_GAME_IN_PROGRESS',
]);

export interface TrackerOptions {
  enabledIds?: ReadonlySet<string>;
  horizonSeconds?: number;
}

/**
 * Turns raw GSI payloads into a snapshot for the UI. It remembers Roshan
 * kills between updates, because Dota only includes an event in a few payloads.
 */
export class GameTracker {
  private matchKey: string | null = null;
  private roshanKills: number[] = [];

  constructor(private options: TrackerOptions = {}) {}

  setOptions(options: TrackerOptions): void {
    this.options = options;
  }

  /** Returns null when the payload has no map data (main menu, or a spectator with no match). */
  update(payload: GsiPayload): GameSnapshot | null {
    const map = payload.map;
    if (!map || map.clock_time === undefined) {
      this.reset(null);
      return null;
    }

    const matchKey = map.matchid ?? null;
    if (matchKey !== this.matchKey) this.reset(matchKey);

    const clock = map.clock_time;
    const gameState = map.game_state ?? null;
    const inTimerState = gameState !== null && TIMER_STATES.has(gameState);

    this.recordRoshanKills(payload, clock);

    const items = payload.items ?? {};
    const carries = (names: ReadonlySet<string>) =>
      CARRIED_SLOTS.some((slot) => names.has(items[slot]?.name ?? ''));
    const neutral = items.neutral0?.name ?? 'empty';
    const teleport = items.teleport0;
    const team = payload.player?.team_name;
    const lastKill = this.roshanKills.at(-1);

    return {
      matchId: matchKey,
      gameState,
      phaseText:
        (gameState && PHASE_TEXT[gameState as GameStateName]) || 'In a game',
      inProgress: gameState === 'DOTA_GAMERULES_STATE_GAME_IN_PROGRESS',
      clockTime: clock,
      paused: map.paused ?? false,
      daytime: map.daytime ?? true,
      nextDayNightSwitch:
        clock >= 0
          ? (Math.floor(clock / DAY_NIGHT_CYCLE) + 1) * DAY_NIGHT_CYCLE
          : null,
      team: team === 'radiant' ? 'radiant' : team === 'dire' ? 'dire' : null,
      heroName: payload.hero?.name ?? null,
      items: {
        hasTeleport: !!teleport && teleport.name !== 'empty',
        hasObserverWard: carries(OBSERVER_WARD_ITEMS),
        hasSentryWard: carries(SENTRY_WARD_ITEMS),
        hasSmoke: carries(SMOKE_ITEMS),
        teleportCooldown: seconds(teleport?.cooldown),
        neutralSlotEmpty: neutral === 'empty',
        neutralCooldown: seconds(items.neutral0?.cooldown),
        neutralTier: NEUTRAL_TIER_TIMES.filter((t) => clock >= t).length || 1,
        wardRestockSeconds: Math.max(
          0,
          Math.ceil(map.ward_purchase_cooldown ?? 0),
        ),
      },
      roshan:
        lastKill === undefined
          ? null
          : roshanWindow(lastKill, this.roshanKills.length),
      upcoming: inTimerState
        ? getUpcomingEvents(clock, {
            enabledIds: this.options.enabledIds,
            horizonSeconds: this.options.horizonSeconds,
          })
        : [],
    };
  }

  private reset(matchKey: string | null): void {
    this.matchKey = matchKey;
    this.roshanKills = [];
  }

  private recordRoshanKills(payload: GsiPayload, clock: number): void {
    const map = payload.map;
    // Event times are game_time (counted from load-in). Convert to the clock.
    const offset =
      map?.game_time !== undefined ? map.game_time - clock : undefined;
    if (offset === undefined) return;

    for (const event of payload.events ?? []) {
      if (event.event_type !== 'roshan_killed' || event.game_time === undefined)
        continue;
      const killedAt = Math.round(event.game_time - offset);
      // The same event shows up in several payloads, so skip ones already recorded.
      if (this.roshanKills.some((t) => Math.abs(t - killedAt) <= 2)) continue;
      this.roshanKills.push(killedAt);
      this.roshanKills.sort((a, b) => a - b);
    }
  }
}

function seconds(value: number | undefined): number {
  return Math.max(0, Math.ceil(value ?? 0));
}
