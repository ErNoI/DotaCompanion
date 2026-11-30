import type { GameSnapshot } from './gameTracker';
import { reminderSecondsFor } from './preferences';

export interface Announcement {
  id: string;
  text: string;
}

/** Reminder time for a timer id (see `reminderSecondsFor`). */
export type ReminderSeconds = (id: string) => number;

/** Whether a timer has gone quiet for an event at game second `at` (see `isStopped`). */
export type Stopped = (id: string, at: number) => boolean;

const defaultReminderSeconds: ReminderSeconds = (id) =>
  reminderSecondsFor(id, {});

const neverStopped: Stopped = () => false;

/**
 * Decides what to say out loud. Call `next` with every snapshot. Each event
 * is announced once, when it comes within its lead time. Muted events are
 * marked as said too, so unmuting one doesn't announce an event that's
 * already halfway through its countdown.
 */
export class Announcer {
  private said = new Set<string>();
  private matchId: string | null = null;
  private lastClock = -Infinity;
  /** Clock second the TP slot became empty, or null while you have one. */
  private tpMissingSince: number | null = null;

  next(
    game: GameSnapshot | null,
    muted: ReadonlySet<string>,
    reminderSeconds: ReminderSeconds = defaultReminderSeconds,
    stopped: Stopped = neverStopped,
  ): Announcement[] {
    if (!game) return [];

    // New match, or the clock jumped back (e.g. a replay): start over.
    if (game.matchId !== this.matchId || game.clockTime < this.lastClock - 5) {
      this.said.clear();
      this.matchId = game.matchId;
      this.tpMissingSince = null;
    }
    this.lastClock = game.clockTime;
    if (game.paused) return [];

    const due: Announcement[] = [];
    // Stopped timers count as said, like muted ones, so nothing plays late.
    const consider = (id: string, key: string, text: string, at: number) => {
      if (this.said.has(key)) return;
      this.said.add(key);
      if (!muted.has(id) && !stopped(id, at)) due.push({ id, text });
    };

    for (const event of game.upcoming) {
      if (
        event.secondsUntil <= 0 ||
        event.secondsUntil > reminderSeconds(event.id)
      )
        continue;
      consider(
        event.id,
        `${event.id}@${event.at}`,
        `${event.label} in ${spokenSeconds(event.secondsUntil)}`,
        event.at,
      );
    }

    const rosh = game.roshan;
    if (rosh) {
      const clock = game.clockTime;
      const untilWindow = rosh.earliest - clock;
      if (untilWindow > 0 && untilWindow <= reminderSeconds('roshan')) {
        consider(
          'roshan',
          `roshan@${rosh.earliest}`,
          `Roshan can respawn in ${spokenSeconds(untilWindow)}`,
          rosh.earliest,
        );
      }
      const untilAegis = rosh.aegisExpiresAt - clock;
      if (untilAegis > 0 && untilAegis <= reminderSeconds('aegis')) {
        consider(
          'aegis',
          `aegis@${rosh.aegisExpiresAt}`,
          `Aegis expires in ${spokenSeconds(untilAegis)}`,
          rosh.aegisExpiresAt,
        );
      }
    }

    // Remind as soon as the TP slot empties, then every N s of game time
    // (30 by default) until you have one again. Uses the game clock, so
    // pauses don't count.
    const clock = game.clockTime;
    if (game.inProgress && clock >= 0 && !game.items.hasTeleport) {
      this.tpMissingSince ??= clock;
      const interval = Math.max(1, reminderSeconds('tp'));
      const reminder = Math.floor((clock - this.tpMissingSince) / interval);
      // The first reminder's key leaves out the interval, so changing the
      // interval in settings doesn't play it again.
      const key =
        reminder === 0
          ? `tp@${this.tpMissingSince}#0`
          : `tp@${this.tpMissingSince}/${interval}#${reminder}`;
      consider('tp', key, 'Buy a TP scroll', clock);
    } else {
      this.tpMissingSince = null;
    }

    return due;
  }
}

function spokenSeconds(seconds: number): string {
  const s = Math.round(seconds);
  return s === 1 ? '1 second' : `${s} seconds`;
}
