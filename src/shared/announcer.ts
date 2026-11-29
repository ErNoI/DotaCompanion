import type { GameSnapshot } from './gameTracker';

export interface Announcement {
  id: string;
  text: string;
}

const ROSHAN_LEAD = 10;
const AEGIS_LEAD = 30;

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

  next(game: GameSnapshot | null, muted: ReadonlySet<string>): Announcement[] {
    if (!game) return [];

    // New match, or the clock jumped back (e.g. a replay): start over.
    if (game.matchId !== this.matchId || game.clockTime < this.lastClock - 5) {
      this.said.clear();
      this.matchId = game.matchId;
    }
    this.lastClock = game.clockTime;
    if (game.paused) return [];

    const due: Announcement[] = [];
    const consider = (id: string, key: string, text: string) => {
      if (this.said.has(key)) return;
      this.said.add(key);
      if (!muted.has(id)) due.push({ id, text });
    };

    for (const event of game.upcoming) {
      if (!event.isSoon || event.secondsUntil <= 0) continue;
      consider(
        event.id,
        `${event.id}@${event.at}`,
        `${event.label} in ${spokenSeconds(event.secondsUntil)}`,
      );
    }

    const rosh = game.roshan;
    if (rosh) {
      const clock = game.clockTime;
      const untilWindow = rosh.earliest - clock;
      if (untilWindow > 0 && untilWindow <= ROSHAN_LEAD) {
        consider(
          'roshan',
          `roshan@${rosh.earliest}`,
          'Roshan can respawn soon',
        );
      }
      const untilAegis = rosh.aegisExpiresAt - clock;
      if (untilAegis > 0 && untilAegis <= AEGIS_LEAD) {
        consider(
          'aegis',
          `aegis@${rosh.aegisExpiresAt}`,
          `Aegis expires in ${spokenSeconds(untilAegis)}`,
        );
      }
    }

    return due;
  }
}

function spokenSeconds(seconds: number): string {
  const s = Math.round(seconds);
  return s === 1 ? '1 second' : `${s} seconds`;
}
