import type { GameSnapshot } from '../shared/gameTracker';
import { isStopped, reminderSecondsFor } from '../shared/preferences';
import bountyIcon from './assets/bounty.png';
import lotusIcon from './assets/Lotus.png';
import powerIcon from './assets/PowerRune.png';
import stackIcon from './assets/stack.jpg';
import token2 from './assets/Token2.png';
import token3 from './assets/Token3.png';
import token4 from './assets/Token4.png';
import tormentorIcon from './assets/Tormentor.png';
import waterIcon from './assets/WaterRune.webp';
import wisdomIcon from './assets/wisdom.png';
import { Tile, urgencyColor } from './Tile';

/** Icons from the old app. Timers without one show a short word instead. */
export const ICONS: Record<string, string> = {
  bounty: bountyIcon,
  water: waterIcon,
  power: powerIcon,
  wisdom: wisdomIcon,
  lotus: lotusIcon,
  stack: stackIcon,
  tormentor: tormentorIcon,
  'neutral-t2': token2,
  'neutral-t3': token3,
  'neutral-t4': token4,
};

const TEXT: Record<string, string> = {
  roshan: 'Roshan',
};

interface DueTimer {
  id: string;
  label: string;
  secondsUntil: number;
  /** Length of the countdown the border colour runs over. */
  windowSeconds: number;
}

/**
 * Timers inside their reminder window (the "s before" number in settings),
 * soonest first. Everything else stays hidden, including timers past their
 * "stop after" minute.
 */
export function dueTimers(
  game: GameSnapshot,
  hiddenTimers: readonly string[],
  reminderSeconds: Readonly<Record<string, number>>,
  stopAfterMinutes: Readonly<Record<string, number | null>> = {},
): DueTimer[] {
  const hidden = new Set(hiddenTimers);
  const due: DueTimer[] = [];

  for (const event of game.upcoming) {
    if (isStopped(event.id, event.at, stopAfterMinutes)) continue;
    const window = reminderSecondsFor(event.id, reminderSeconds);
    if (event.secondsUntil <= window) {
      due.push({
        id: event.id,
        label: event.label,
        secondsUntil: event.secondsUntil,
        windowSeconds: window,
      });
    }
  }

  // Roshan: shows before his respawn window opens, and stays up (counting
  // down to the latest respawn) while he may be alive.
  const rosh = game.roshan;
  const clock = game.clockTime;
  if (
    rosh &&
    clock < rosh.latest &&
    !isStopped('roshan', rosh.earliest, stopAfterMinutes)
  ) {
    const window = reminderSecondsFor('roshan', reminderSeconds);
    if (clock >= rosh.earliest) {
      due.push({
        id: 'roshan',
        label: 'Roshan may be up',
        secondsUntil: rosh.latest - clock,
        windowSeconds: rosh.latest - rosh.earliest,
      });
    } else if (rosh.earliest - clock <= window) {
      due.push({
        id: 'roshan',
        label: 'Roshan can respawn',
        secondsUntil: rosh.earliest - clock,
        windowSeconds: window,
      });
    }
  }

  return due
    .filter((timer) => !hidden.has(timer.id))
    .sort((a, b) => a.secondsUntil - b.secondsUntil);
}

export function TimerTiles({ timers }: { timers: readonly DueTimer[] }) {
  return timers.map((timer) => (
    <Tile
      key={timer.id}
      icon={ICONS[timer.id]}
      text={TEXT[timer.id] ?? timer.label}
      label={`${timer.label} in ${Math.ceil(timer.secondsUntil)} s`}
      countdown={timer.secondsUntil}
      borderColor={urgencyColor(timer.secondsUntil, timer.windowSeconds)}
    />
  ));
}
