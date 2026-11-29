import { describe, expect, it } from 'vitest';
import { Announcer } from './announcer';
import type { GameSnapshot } from './gameTracker';
import { getUpcomingEvents, roshanWindow } from './timerEngine';

const snapshot = (
  clock: number,
  extra: Partial<GameSnapshot> = {},
): GameSnapshot => ({
  matchId: '1',
  gameState: 'DOTA_GAMERULES_STATE_GAME_IN_PROGRESS',
  phaseText: 'Game in progress',
  inProgress: true,
  clockTime: clock,
  paused: false,
  daytime: true,
  nextDayNightSwitch: null,
  team: 'radiant',
  heroName: null,
  items: {
    hasTeleport: true,
    teleportCooldown: 0,
    neutralSlotEmpty: false,
    neutralCooldown: 0,
    neutralTier: 1,
    wardRestockSeconds: 0,
  },
  roshan: null,
  upcoming: getUpcomingEvents(clock),
  ...extra,
});

const none = new Set<string>();

describe('Announcer', () => {
  it('announces an event once when it enters its lead time', () => {
    const a = new Announcer();
    expect(a.next(snapshot(205), none).map((x) => x.text)).toEqual([]);
    expect(a.next(snapshot(210), none).map((x) => x.text)).toEqual([
      'Bounty runes in 30 seconds',
    ]);
    expect(a.next(snapshot(211), none)).toEqual([]);
  });

  it('skips muted events and does not announce them after unmuting', () => {
    const a = new Announcer();
    expect(a.next(snapshot(210), new Set(['bounty']))).toEqual([]);
    expect(a.next(snapshot(212), none)).toEqual([]);
  });

  it('starts over in a new match', () => {
    const a = new Announcer();
    a.next(snapshot(210), none);
    expect(a.next(snapshot(210, { matchId: '2' }), none)).toHaveLength(1);
  });

  it('stays quiet while paused', () => {
    expect(new Announcer().next(snapshot(210, { paused: true }), none)).toEqual(
      [],
    );
  });

  it('reminds every 30 s while there is no TP, and stops once you buy one', () => {
    const a = new Announcer();
    const noTp = (clock: number, hasTeleport = false) =>
      a
        .next(
          snapshot(clock, {
            upcoming: [],
            items: { ...snapshot(0).items, hasTeleport },
          }),
          none,
        )
        .map((x) => x.text);
    expect(noTp(600)).toEqual([]);
    expect(noTp(629)).toEqual([]);
    expect(noTp(630)).toEqual(['Buy a TP scroll']);
    expect(noTp(645)).toEqual([]);
    expect(noTp(660)).toEqual(['Buy a TP scroll']);
    expect(noTp(670, true)).toEqual([]);
    expect(noTp(680)).toEqual([]);
    expect(noTp(710)).toEqual(['Buy a TP scroll']);
  });

  it('does not remind about TP before the horn or when muted', () => {
    const a = new Announcer();
    const at = (clock: number, muted = none) =>
      a.next(
        snapshot(clock, {
          upcoming: [],
          items: { ...snapshot(0).items, hasTeleport: false },
        }),
        muted,
      );
    expect(at(-60)).toEqual([]);
    expect(at(-20)).toEqual([]);
    expect(at(0)).toEqual([]);
    expect(at(30, new Set(['tp']))).toEqual([]);
  });

  it('announces the Roshan window and Aegis expiry', () => {
    const a = new Announcer();
    const roshan = roshanWindow(1200, 1);
    const at = (clock: number) =>
      a
        .next(snapshot(clock, { upcoming: [], roshan }), none)
        .map((x) => x.text);
    expect(at(1475)).toEqual(['Aegis expires in 25 seconds']);
    expect(at(1672)).toEqual(['Roshan can respawn soon']);
  });
});
