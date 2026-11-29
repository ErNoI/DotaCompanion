import { ROSHAN, TIMINGS, type Schedule, type TimingDef } from './timings';

export interface UpcomingEvent {
  id: string;
  label: string;
  /** Game-clock second the event happens at. */
  at: number;
  secondsUntil: number;
  /**
   * The countdown length a progress bar should use: the time between spawns
   * (capped at the horizon), or the horizon for one-off events. Every bar
   * starts empty when its row appears.
   */
  windowSeconds: number;
  /** Within the event's lead time. */
  isSoon: boolean;
}

/** The first occurrence at or after `clock`, or null if there are no more. */
export function nextOccurrence(
  schedule: Schedule,
  clock: number,
): number | null {
  if (schedule.kind === 'once') {
    return schedule.at >= clock ? schedule.at : null;
  }
  const { first, interval, until } = schedule;
  const at =
    clock <= first
      ? first
      : first + Math.ceil((clock - first) / interval) * interval;
  return until !== undefined && at > until ? null : at;
}

export interface UpcomingOptions {
  /** Only show events at most this many seconds away. */
  horizonSeconds?: number;
  /** If set, only these timing ids are shown. */
  enabledIds?: ReadonlySet<string>;
  defs?: readonly TimingDef[];
}

export function getUpcomingEvents(
  clock: number,
  { horizonSeconds = 150, enabledIds, defs = TIMINGS }: UpcomingOptions = {},
): UpcomingEvent[] {
  const events: UpcomingEvent[] = [];
  for (const def of defs) {
    if (enabledIds && !enabledIds.has(def.id)) continue;
    const at = nextOccurrence(def.schedule, clock);
    if (at === null) continue;
    const secondsUntil = at - clock;
    if (secondsUntil > horizonSeconds) continue;
    events.push({
      id: def.id,
      label: def.label,
      at,
      secondsUntil,
      windowSeconds:
        def.schedule.kind === 'recurring'
          ? Math.min(def.schedule.interval, horizonSeconds)
          : horizonSeconds,
      isSoon: secondsUntil <= def.leadSeconds,
    });
  }
  return events.sort((a, b) => a.secondsUntil - b.secondsUntil);
}

export interface RoshanWindow {
  /** 1-based kill number this window follows. */
  killNumber: number;
  killedAt: number;
  earliest: number;
  latest: number;
  aegisExpiresAt: number;
}

/** Respawn window after a Roshan kill, for 7.42 rules. `killNumber` is 1-based. */
export function roshanWindow(
  killedAt: number,
  killNumber: number,
): RoshanWindow {
  const minRespawn = Math.max(
    ROSHAN.baseMinRespawn - (killNumber - 1) * ROSHAN.reductionPerKill,
    ROSHAN.floorMinRespawn,
  );
  return {
    killNumber,
    killedAt,
    earliest: killedAt + minRespawn,
    latest: killedAt + minRespawn + ROSHAN.windowLength,
    aegisExpiresAt: killedAt + ROSHAN.aegisDuration,
  };
}
