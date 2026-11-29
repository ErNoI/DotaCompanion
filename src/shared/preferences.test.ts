import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES, withDefaults } from './preferences';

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
      voice: { enabled: true, volume: 0.9 },
    });
  });

  it('prefers hiddenTimers when both are saved', () => {
    const saved = { hiddenTimers: ['lotus'], voice: { muted: ['stack'] } };
    expect(withDefaults(saved).hiddenTimers).toEqual(['lotus']);
  });
});
