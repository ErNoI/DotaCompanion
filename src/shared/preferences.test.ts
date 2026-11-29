import { describe, expect, it } from 'vitest';
import {
  clampReminderSeconds,
  DEFAULT_PREFERENCES,
  reminderSecondsFor,
  withDefaults,
} from './preferences';

describe('withDefaults', () => {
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
      hiddenTimers: ['stack'],
      reminderSeconds: {},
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
    expect(reminderSecondsFor('bounty', {})).toBe(30);
    expect(reminderSecondsFor('bounty', { bounty: 45 })).toBe(45);
    expect(reminderSecondsFor('tp', {})).toBe(30);
  });

  it('keeps values within 5–120 s', () => {
    expect(clampReminderSeconds(1)).toBe(5);
    expect(clampReminderSeconds(500)).toBe(120);
    expect(clampReminderSeconds(42.6)).toBe(43);
  });
});
