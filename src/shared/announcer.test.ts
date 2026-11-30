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
    hasObserverWard: false,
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

  it('reminds as soon as the last TP is used, then every 30 s until you buy one', () => {
    const a = new Announcer();
    const tp = (clock: number, hasTeleport = false) =>
      a
        .next(
          snapshot(clock, {
            upcoming: [],
            items: { ...snapshot(0).items, hasTeleport },
          }),
          none,
        )
        .map((x) => x.text);
    expect(tp(590, true)).toEqual([]);
    expect(tp(600)).toEqual(['Buy a TP scroll']);
    expect(tp(601)).toEqual([]);
    expect(tp(629)).toEqual([]);
    expect(tp(630)).toEqual(['Buy a TP scroll']);
    expect(tp(660)).toEqual(['Buy a TP scroll']);
    expect(tp(670, true)).toEqual([]);
    expect(tp(680)).toEqual(['Buy a TP scroll']);
    expect(tp(710)).toEqual(['Buy a TP scroll']);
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
    expect(at(0, new Set(['tp']))).toEqual([]);
    expect(at(30, new Set(['tp']))).toEqual([]);
  });

  it('does not repeat the first TP reminder when the interval changes', () => {
    const a = new Announcer();
    const at = (clock: number, interval: number) =>
      a
        .next(
          snapshot(clock, {
            upcoming: [],
            items: { ...snapshot(0).items, hasTeleport: false },
          }),
          none,
          (id) => (id === 'tp' ? interval : 30),
        )
        .map((x) => x.text);
    expect(at(600, 30)).toEqual(['Buy a TP scroll']);
    expect(at(605, 60)).toEqual([]);
  });

  it('uses the reminder times the user picked', () => {
    const a = new Announcer();
    const custom = (id: string) => (id === 'bounty' ? 60 : 0);
    expect(a.next(snapshot(179), none, custom)).toEqual([]);
    expect(a.next(snapshot(180), none, custom).map((x) => x.text)).toEqual([
      'Bounty runes in 60 seconds',
    ]);
  });

  it('repeats the TP reminder at the chosen interval', () => {
    const a = new Announcer();
    const every45 = (id: string) => (id === 'tp' ? 45 : 30);
    const at = (clock: number) =>
      a
        .next(
          snapshot(clock, {
            upcoming: [],
            items: { ...snapshot(0).items, hasTeleport: false },
          }),
          none,
          every45,
        )
        .map((x) => x.text);
    expect(at(600)).toEqual(['Buy a TP scroll']);
    expect(at(630)).toEqual([]);
    expect(at(645)).toEqual(['Buy a TP scroll']);
    expect(at(690)).toEqual(['Buy a TP scroll']);
  });

  it('announces the Roshan window and Aegis expiry', () => {
    const a = new Announcer();
    const roshan = roshanWindow(1200, 1);
    const at = (clock: number) =>
      a
        .next(snapshot(clock, { upcoming: [], roshan }), none)
        .map((x) => x.text);
    expect(at(1475)).toEqual(['Aegis expires in 25 seconds']);
    expect(at(1672)).toEqual(['Roshan can respawn in 8 seconds']);
  });
});

describe('Announcer stop after', () => {
  const stopPowerAt20 = (id: string, at: number) => id === 'power' && at > 1200;
  const power = (a: Announcer, clock: number) =>
    a
      .next(snapshot(clock), none, undefined, stopPowerAt20)
      .filter((x) => x.id === 'power');

  it('still announces the power rune at 20:00', () => {
    expect(power(new Announcer(), 1180)).toHaveLength(1);
  });

  it('goes quiet after the stop minute', () => {
    expect(power(new Announcer(), 1300)).toEqual([]);
  });
});
