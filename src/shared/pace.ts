/** Last-hit pace: how your last hits compare to a goal of N by 10:00, kept up all game. */

export interface LastHitPace {
  lastHits: number;
  /** Last hits the goal asks for at this point in the game. */
  target: number;
  /** True when you have at least the target. */
  onTrack: boolean;
}

/** The pace shows from 1:00, so the first creep wave doesn't flash red. */
export const PACE_STARTS_AT = 60;

/**
 * Compares last hits to a steady pace of `goalPer10Min` every 10 minutes.
 * Null before 1:00 or when Dota doesn't send last hits (e.g. spectating).
 */
export function lastHitPace(
  lastHits: number | null,
  clock: number,
  goalPer10Min: number,
): LastHitPace | null {
  if (lastHits === null || clock < PACE_STARTS_AT) return null;
  const target = Math.round((goalPer10Min * clock) / 600);
  return { lastHits, target, onTrack: lastHits >= target };
}
