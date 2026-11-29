/**
 * Types for the JSON payload Dota 2 posts through Game State Integration.
 *
 * Everything is optional: Dota only sends the sections enabled in the cfg,
 * and sends almost nothing while you're in the main menu. Enum-like values
 * come through in lowercase ("radiant", "playing"), except `game_state`.
 * Shapes are based on a real payload (see fixtures/gsi-in-game.json).
 */

export type GameStateName =
  | 'DOTA_GAMERULES_STATE_INIT'
  | 'DOTA_GAMERULES_STATE_WAIT_FOR_PLAYERS_TO_LOAD'
  | 'DOTA_GAMERULES_STATE_HERO_SELECTION'
  | 'DOTA_GAMERULES_STATE_STRATEGY_TIME'
  | 'DOTA_GAMERULES_STATE_TEAM_SHOWCASE'
  | 'DOTA_GAMERULES_STATE_WAIT_FOR_MAP_TO_LOAD'
  | 'DOTA_GAMERULES_STATE_PRE_GAME'
  | 'DOTA_GAMERULES_STATE_GAME_IN_PROGRESS'
  | 'DOTA_GAMERULES_STATE_POST_GAME'
  | 'DOTA_GAMERULES_STATE_DISCONNECT'
  | 'DOTA_GAMERULES_STATE_CUSTOM_GAME_SETUP'
  | 'DOTA_GAMERULES_STATE_LAST';

export interface GsiProvider {
  name?: string;
  appid?: number;
  version?: number;
  timestamp?: number;
}

export interface GsiMap {
  name?: string;
  matchid?: string;
  game_time?: number;
  clock_time?: number;
  daytime?: boolean;
  nightstalker_night?: boolean;
  radiant_score?: number;
  dire_score?: number;
  game_state?: GameStateName | (string & {});
  paused?: boolean;
  win_team?: string;
  customgamename?: string;
  ward_purchase_cooldown?: number;
}

export interface GsiPlayer {
  steamid?: string;
  accountid?: string;
  name?: string;
  activity?: 'menu' | 'playing' | (string & {});
  kills?: number;
  deaths?: number;
  assists?: number;
  last_hits?: number;
  denies?: number;
  team_name?: 'radiant' | 'dire' | (string & {});
  gold?: number;
  gold_reliable?: number;
  gold_unreliable?: number;
  gpm?: number;
  xpm?: number;
}

export interface GsiHero {
  id?: number;
  name?: string;
  level?: number;
  xp?: number;
  alive?: boolean;
  respawn_seconds?: number;
  buyback_cost?: number;
  buyback_cooldown?: number;
  health?: number;
  max_health?: number;
  mana?: number;
  max_mana?: number;
}

export interface GsiItem {
  /** "empty" when the slot has nothing in it. */
  name: string;
  purchaser?: number;
  item_level?: number;
  can_cast?: boolean;
  cooldown?: number;
  passive?: boolean;
  charges?: number;
  item_charges?: number;
}

/** Keys are slot0–slot8, stash0–stash5, teleport0, neutral0. */
export type GsiItems = Partial<Record<string, GsiItem>>;

export interface GsiEvent {
  game_time?: number;
  event_type?: 'roshan_killed' | 'aegis_picked_up' | (string & {});
  killed_by_team?: string;
  killer_player_id?: number;
  player_id?: number;
  [key: string]: unknown;
}

export interface GsiPayload {
  auth?: { token?: string };
  provider?: GsiProvider;
  map?: GsiMap;
  player?: GsiPlayer;
  hero?: GsiHero;
  items?: GsiItems;
  events?: GsiEvent[];
  previously?: unknown;
  added?: unknown;
  [section: string]: unknown;
}
