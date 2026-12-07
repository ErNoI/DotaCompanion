import { describe, expect, it } from 'vitest';
import sample from '../../fixtures/gsi-in-game.json';
import { GameTracker } from './gameTracker';
import type { GsiPayload } from './gsi';

const inGame = sample as unknown as GsiPayload;

const withMap = (
  map: GsiPayload['map'],
  events?: GsiPayload['events'],
): GsiPayload => ({
  ...inGame,
  map: { ...inGame.map, ...map },
  events,
});

describe('GameTracker with the sample payload', () => {
  it('builds a snapshot from a real in-game payload', () => {
    const snapshot = new GameTracker().update(inGame);
    expect(snapshot).toMatchObject({
      clockTime: 167,
      inProgress: true,
      phaseText: 'Game in progress',
      daytime: true,
      nextDayNightSwitch: 300,
      team: 'radiant',
      heroName: 'npc_dota_hero_slardar',
      lastHits: 0,
      items: {
        hasTeleport: true,
        hasObserverWard: false,
        hasSentryWard: false,
        hasSmoke: false,
        teleportCooldown: 0,
        wardRestockSeconds: 0,
      },
      roshan: null,
    });
    expect(snapshot?.upcoming.map((e) => e.id)).toEqual([
      'stack',
      'lotus',
      'bounty',
      'water',
      'night',
    ]);
  });

  it('reads last hits, and none without player data', () => {
    const player = { ...inGame.player, last_hits: 37 };
    expect(new GameTracker().update({ ...inGame, player })?.lastHits).toBe(37);
    expect(
      new GameTracker().update({ ...inGame, player: undefined })?.lastHits,
    ).toBeNull();
  });

  it('reads item cooldowns', () => {
    const snapshot = new GameTracker().update({
      ...withMap({ clock_time: 1000, ward_purchase_cooldown: 74.2 }),
      items: {
        teleport0: { name: 'item_tpscroll', cooldown: 41.3 },
      },
    });
    expect(snapshot?.items).toEqual({
      hasTeleport: true,
      hasObserverWard: false,
      hasSentryWard: false,
      hasSmoke: false,
      teleportCooldown: 42,
      wardRestockSeconds: 75,
    });
  });

  it('sees observer wards in the inventory, backpack or combined stack', () => {
    const wardsIn = (slot: string, name: string) =>
      new GameTracker().update({ ...inGame, items: { [slot]: { name } } })
        ?.items.hasObserverWard;
    expect(wardsIn('slot2', 'item_ward_observer')).toBe(true);
    expect(wardsIn('slot7', 'item_ward_observer')).toBe(true);
    expect(wardsIn('slot0', 'item_ward_dispenser')).toBe(true);
    expect(wardsIn('slot0', 'item_ward_sentry')).toBe(false);
    expect(wardsIn('stash0', 'item_ward_observer')).toBe(false);
  });

  it('sees sentry wards and smoke the same way', () => {
    const itemsIn = (slot: string, name: string) =>
      new GameTracker().update({ ...inGame, items: { [slot]: { name } } })
        ?.items;
    expect(itemsIn('slot3', 'item_ward_sentry')?.hasSentryWard).toBe(true);
    expect(itemsIn('slot0', 'item_ward_dispenser')?.hasSentryWard).toBe(true);
    expect(itemsIn('slot0', 'item_ward_observer')?.hasSentryWard).toBe(false);
    expect(itemsIn('slot8', 'item_smoke_of_deceit')?.hasSmoke).toBe(true);
    expect(itemsIn('stash0', 'item_smoke_of_deceit')?.hasSmoke).toBe(false);
  });

  it('returns null in the main menu', () => {
    expect(new GameTracker().update({ provider: inGame.provider })).toBeNull();
  });

  it('shows no timers during hero selection', () => {
    const snapshot = new GameTracker().update(
      withMap({
        game_state: 'DOTA_GAMERULES_STATE_HERO_SELECTION',
        clock_time: -30,
      }),
    );
    expect(snapshot?.phaseText).toBe('Pick your hero');
    expect(snapshot?.upcoming).toEqual([]);
  });
});

describe('GameTracker Roshan tracking', () => {
  // In the sample, game_time - clock_time = 127.
  const kill = (clock: number) => ({
    event_type: 'roshan_killed',
    game_time: clock + 127,
  });

  it('remembers a kill after the event stops being sent, and counts repeats once', () => {
    const tracker = new GameTracker();
    tracker.update(
      withMap({ clock_time: 1201, game_time: 1328 }, [kill(1200)]),
    );
    tracker.update(
      withMap({ clock_time: 1202, game_time: 1329 }, [kill(1200)]),
    );
    const later = tracker.update(
      withMap({ clock_time: 1300, game_time: 1427 }, []),
    );
    expect(later?.roshan).toMatchObject({
      killNumber: 1,
      earliest: 1680,
      latest: 1860,
    });
  });

  it('shortens the window on the second kill', () => {
    const tracker = new GameTracker();
    tracker.update(
      withMap({ clock_time: 1201, game_time: 1328 }, [kill(1200)]),
    );
    const second = tracker.update(
      withMap({ clock_time: 2001, game_time: 2128 }, [kill(2000)]),
    );
    expect(second?.roshan).toMatchObject({ killNumber: 2, earliest: 2420 });
  });

  it('forgets kills when a new match starts', () => {
    const tracker = new GameTracker();
    tracker.update(
      withMap({ clock_time: 1201, game_time: 1328 }, [kill(1200)]),
    );
    const next = tracker.update(
      withMap({ matchid: '123', clock_time: 10, game_time: 137 }),
    );
    expect(next?.roshan).toBeNull();
  });
});
