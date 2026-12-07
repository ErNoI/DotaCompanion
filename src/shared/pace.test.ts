import { describe, expect, it } from 'vitest';
import { lastHitPace } from './pace';

describe('lastHitPace', () => {
  it('scales the goal to the game clock', () => {
    // Goal 50 by 10:00 → 25 at 5:00, 100 at 20:00.
    expect(lastHitPace(25, 300, 50)?.target).toBe(25);
    expect(lastHitPace(90, 1200, 50)?.target).toBe(100);
  });

  it('is on track at or above the target, and behind below it', () => {
    expect(lastHitPace(55, 600, 50)?.onTrack).toBe(true);
    expect(lastHitPace(50, 600, 50)?.onTrack).toBe(true);
    expect(lastHitPace(49, 600, 50)?.onTrack).toBe(false);
  });

  it('hides before 1:00 and without last-hit data', () => {
    expect(lastHitPace(0, 59, 50)).toBeNull();
    expect(lastHitPace(null, 600, 50)).toBeNull();
  });
});
