import { useEffect, useState } from 'react';
import type { GameSnapshot } from '../shared/gameTracker';
import { lastHitPace } from '../shared/pace';
import { itemSlots, StatusBar } from './ItemStatus';
import { OverlayLayout } from './OverlayLayout';
import { Tile, urgencyColor } from './Tile';
import { ICONS } from './TimerTiles';

/** How long a preview runs before it closes itself. */
export const PREVIEW_SECONDS = 15;

interface SampleTimer {
  icon: string;
  label: string;
  /** Countdown when the preview starts. It loops back to this at 0. */
  startsAt: number;
}

/**
 * Sample notifications. Countdowns are spread out so the preview shows
 * every border colour, from green to red.
 */
export const SAMPLE_TIMERS: readonly SampleTimer[] = [
  { icon: ICONS.stack, label: 'Stack camps', startsAt: 8 },
  { icon: ICONS.power, label: 'Power rune', startsAt: 14 },
  { icon: ICONS.water, label: 'Water runes', startsAt: 18 },
  { icon: ICONS.lotus, label: 'Healing Lotus', startsAt: 21 },
  { icon: ICONS.night, label: 'Night falls', startsAt: 24 },
  { icon: ICONS.bounty, label: 'Bounty runes', startsAt: 27 },
  { icon: ICONS.wisdom, label: 'Shrines of Wisdom', startsAt: 41 },
  { icon: ICONS.tormentor, label: 'Tormentors spawn', startsAt: 55 },
];

/** A sample inventory with a bit of everything: some items missing, one you have, wards restocking. */
function sampleItems(elapsed: number): GameSnapshot['items'] {
  return {
    hasTeleport: false,
    hasObserverWard: false,
    hasSentryWard: true,
    hasSmoke: false,
    teleportCooldown: 0,
    wardRestockSeconds: Math.max(1, Math.ceil(45 - elapsed)),
  };
}

/**
 * A sample pace at 9:00 that starts well behind and catches up during the
 * preview, so the number turns from red to green.
 */
function samplePace(elapsed: number, goal: number) {
  const clock = 540;
  const target = Math.round((goal * clock) / 600);
  const lastHits = Math.max(0, target - 6 + Math.floor(elapsed * 0.9));
  return lastHitPace(lastHits, clock, goal);
}

/**
 * Shows how the overlay looks in a match: the item slots (following your
 * support mode and TP settings) and `count` sample notifications counting down.
 */
export function PreviewTiles({
  count,
  startedAt,
  hiddenTimers,
  supportMode,
  paceGoal,
  mirrored,
  showNotifications,
  onStop,
}: {
  count: number;
  startedAt: number;
  hiddenTimers: readonly string[];
  supportMode: boolean;
  /** Last-hit goal to show a sample pace for, or null when the pace tile is off. */
  paceGoal: number | null;
  /** Items on the right and notifications on the left. */
  mirrored: boolean;
  /** Sample notifications only show when notifications are turned on. */
  showNotifications: boolean;
  onStop: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const elapsed = (now - startedAt) / 1000;
  const left = Math.max(0, Math.ceil(PREVIEW_SECONDS - elapsed));

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2 rounded-lg border border-amber-400/30 bg-zinc-950/90 px-3 py-1.5 text-sm">
        <span className="text-amber-200">Preview</span>
        <span className="text-zinc-400">ends in {left} s</span>
        <button
          type="button"
          onClick={onStop}
          className="ml-auto rounded-md px-2 py-0.5 text-zinc-300 hover:bg-white/10"
        >
          Stop
        </button>
      </div>
      <OverlayLayout
        mirrored={mirrored}
        status={
          <StatusBar
            mirrored={mirrored}
            pace={paceGoal === null ? null : samplePace(elapsed, paceGoal)}
            slots={itemSlots(sampleItems(elapsed), hiddenTimers, supportMode)}
          />
        }
        notifications={
          showNotifications
            ? SAMPLE_TIMERS.slice(0, count).map((timer) => {
                const secondsUntil =
                  timer.startsAt - (elapsed % timer.startsAt) || timer.startsAt;
                return (
                  <Tile
                    key={timer.label}
                    icon={timer.icon}
                    label={`${timer.label} (preview)`}
                    countdown={secondsUntil}
                    borderColor={urgencyColor(secondsUntil, 30)}
                  />
                );
              })
            : null
        }
      />
    </div>
  );
}
