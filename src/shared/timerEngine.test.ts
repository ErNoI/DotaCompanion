import { describe, expect, it } from 'vitest';
import { getUpcomingEvents, nextOccurrence, roshanWindow } from './timerEngine';
import { formatClock } from './format';

describe('nextOccurrence', () => {
  const every3From3 = { kind: 'recurring', first: 180, interval: 180 } as const;

  it('returns the first spawn before it happens', () => {
    expect(nextOccurrence(every3From3, -90)).toBe(180);
    expect(nextOccurrence(every3From3, 179)).toBe(180);
  });

  it('counts an event as happening at its exact second', () => {
    expect(nextOccurrence(every3From3, 180)).toBe(180);
    expect(nextOccurrence(every3From3, 181)).toBe(360);
  });

  it('stops after `until`', () => {
    const water = {
      kind: 'recurring',
      first: 120,
      interval: 120,
      until: 240,
    } as const;
    expect(nextOccurrence(water, 200)).toBe(240);
    expect(nextOccurrence(water, 241)).toBeNull();
  });

  it('handles one-off events', () => {
    const once = { kind: 'once', at: 900 } as const;
    expect(nextOccurrence(once, 899)).toBe(900);
    expect(nextOccurrence(once, 901)).toBeNull();
  });
});

describe('getUpcomingEvents', () => {
  it('lists the 7.42 events due soon at 2:47, sorted', () => {
    const events = getUpcomingEvents(167);
    expect(events.map((e) => [e.id, e.at])).toEqual([
      ['stack', 173],
      ['lotus', 180],
      ['bounty', 240],
      ['water', 240],
      ['night', 300],
    ]);
    expect(events.find((e) => e.id === 'stack')?.isSoon).toBe(true);
    expect(events.find((e) => e.id === 'bounty')?.isSoon).toBe(false);
  });

  it('counts down to night at 5:00, 15:00, 25:00 and so on', () => {
    const nextNight = (clock: number) =>
      getUpcomingEvents(clock).find((e) => e.id === 'night')?.at;
    expect(nextNight(200)).toBe(300);
    expect(nextNight(301)).toBeUndefined(); // 15:00 is too far ahead
    expect(nextNight(800)).toBe(900);
    expect(nextNight(1400)).toBe(1500);
  });
  it('switches from water runes to power runes at 6:00', () => {
    const ids = getUpcomingEvents(300).map((e) => e.id);
    expect(ids).toContain('power');
    expect(ids).not.toContain('water');
  });

  it('shows the 0:00 bounty runes before the horn', () => {
    expect(getUpcomingEvents(-20)[0]).toMatchObject({
      id: 'bounty',
      secondsUntil: 20,
      isSoon: true,
    });
  });

  it('only shows enabled timings', () => {
    const events = getUpcomingEvents(167, { enabledIds: new Set(['lotus']) });
    expect(events.map((e) => e.id)).toEqual(['lotus']);
  });
});

describe('roshanWindow', () => {
  it('uses 8–11 min after the first kill', () => {
    expect(roshanWindow(1200, 1)).toMatchObject({
      earliest: 1680,
      latest: 1860,
      aegisExpiresAt: 1500,
    });
  });

  it('shortens by a minute per kill, down to 5 min', () => {
    expect(roshanWindow(0, 2).earliest).toBe(420);
    expect(roshanWindow(0, 4).earliest).toBe(300);
    expect(roshanWindow(0, 9).earliest).toBe(300);
  });
});

describe('formatClock', () => {
  it('formats positive and negative times', () => {
    expect(formatClock(167)).toBe('2:47');
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(-75)).toBe('-1:15');
    expect(formatClock(3725)).toBe('62:05');
  });
});
