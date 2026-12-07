import { describe, expect, it } from 'vitest';
import {
  clampReminderSeconds,
  clampStopAfterMinutes,
  DEFAULT_PREFERENCES,
  isStopped,
  stopAfterFor,
  TIMER_ITEMS,
  reminderSecondsFor,
  withDefaults,
} from './preferences';

describe('withDefaults', () => {
  it('keeps support mode off unless turned on', () => {
    expect(withDefaults(undefined).supportMode).toBe(false);
    expect(withDefaults({ supportMode: true }).supportMode).toBe(true);
  });

  it('shows last-hit pace with a goal of 50, kept within limits', () => {
    expect(withDefaults(undefined)).toMatchObject({
      lastHitPace: true,
      lastHitGoal: 50,
    });
    expect(withDefaults({ lastHitGoal: 72 }).lastHitGoal).toBe(72);
    expect(withDefaults({ lastHitGoal: 900 }).lastHitGoal).toBe(150);
  });

  it('starts at medium icons and ignores sizes it does not know', () => {
    expect(withDefaults(undefined).tileSize).toBe('medium');
    expect(withDefaults({ tileSize: 'large' }).tileSize).toBe('large');
    expect(withDefaults({ tileSize: 'huge' as 'large' }).tileSize).toBe(
      'medium',
    );
  });

  it('uses defaults on first run', () => {
    expect(withDefaults(undefined)).toEqual(DEFAULT_PREFERENCES);
  });

  it('turns timers muted in older versions into hidden timers', () => {
    const saved = {
      clickThrough: true,
      voice: { enabled: true, volume: 0.9, muted: ['stack'] },
    };
    expect(withDefaults(saved)).toEqual({
      clickThrough: true,
      tileSize: 'medium',
      supportMode: false,
      lastHitPace: true,
      lastHitGoal: 50,
      hiddenTimers: ['stack'],
      reminderSeconds: {},
      stopAfterMinutes: {},
      voice: { enabled: true, volume: 0.9 },
    });
  });

  it('keeps saved reminder times', () => {
    expect(
      withDefaults({ reminderSeconds: { bounty: 45 } }).reminderSeconds,
    ).toEqual({ bounty: 45 });
  });

  it('prefers hiddenTimers when both are saved', () => {
    const saved = { hiddenTimers: ['lotus'], voice: { muted: ['stack'] } };
    expect(withDefaults(saved).hiddenTimers).toEqual(['lotus']);
  });
});

describe('reminder seconds', () => {
  it('uses the default unless the user changed it', () => {
    expect(reminderSecondsFor('bounty', {})).toBe(20);
    expect(reminderSecondsFor('bounty', { bounty: 45 })).toBe(45);
    expect(reminderSecondsFor('tp', {})).toBe(30);
  });

  it('starts with the out-of-the-box reminder times', () => {
    const seconds = (id: string) => reminderSecondsFor(id, {});
    expect(seconds('bounty')).toBe(20);
    expect(seconds('power')).toBe(20);
    expect(seconds('water')).toBe(20);
    expect(seconds('lotus')).toBe(20);
    expect(seconds('wisdom')).toBe(30);
  });

  it('keeps values within 5–120 s', () => {
    expect(clampReminderSeconds(1)).toBe(5);
    expect(clampReminderSeconds(500)).toBe(120);
    expect(clampReminderSeconds(42.6)).toBe(43);
  });
});

describe('stop after', () => {
  it('starts with the out-of-the-box stop times', () => {
    const stop = (id: string) => stopAfterFor(id, {});
    expect(stop('bounty')).toBe(10);
    expect(stop('power')).toBe(15);
    expect(stop('lotus')).toBe(10);
    expect(stop('wisdom')).toBe(30);
    expect(stop('roshan')).toBeNull();
    expect(stop('tp')).toBeNull();
  });

  it('runs all game when there is no stop time', () => {
    expect(isStopped('roshan', 3600, {})).toBe(false);
  });

  it('lets the user turn a default stop time off', () => {
    expect(isStopped('power', 3600, {})).toBe(true);
    expect(isStopped('power', 3600, { power: null })).toBe(false);
  });

  it('keeps events up to and including the stop minute', () => {
    expect(isStopped('power', 1200, { power: 20 })).toBe(false);
    expect(isStopped('power', 1320, { power: 20 })).toBe(true);
  });

  it('keeps stop minutes within 1–120', () => {
    expect(clampStopAfterMinutes(0)).toBe(1);
    expect(clampStopAfterMinutes(300)).toBe(120);
    expect(clampStopAfterMinutes(9.6)).toBe(10);
  });

  it('only offers a stop time for timers that repeat', () => {
    const stoppable = TIMER_ITEMS.filter((t) => t.canStop).map((t) => t.id);
    expect(stoppable).toContain('power');
    expect(stoppable).toContain('lotus');
    expect(stoppable).not.toContain('water'); // ends at 4:00 on its own
    expect(stoppable).not.toContain('tormentor'); // happens once
  });

  it('keeps saved stop minutes', () => {
    expect(
      withDefaults({ stopAfterMinutes: { lotus: 10 } }).stopAfterMinutes,
    ).toEqual({ lotus: 10 });
  });
});
