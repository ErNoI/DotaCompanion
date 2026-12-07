import { useContext } from 'react';
import type { LastHitPace } from '../shared/pace';
import { TileSizeContext } from './Tile';
import type { TileSize } from '../shared/preferences';

/** Number size per icon size, so it scales with the rest of the overlay. */
const TEXT: Record<TileSize, string> = {
  small: 'text-lg',
  medium: 'text-2xl',
  large: 'text-3xl',
};

/**
 * The last hits you should have by now, as a plain number with no box:
 * green when you have at least that many, red when you're below.
 */
export function PaceTarget({ pace }: { pace: LastHitPace }) {
  const size = TEXT[useContext(TileSizeContext)];
  const { lastHits, target, onTrack } = pace;
  const label = `Last-hit target ${target}, you have ${lastHits}`;

  return (
    <span
      title={label}
      aria-label={label}
      className={`font-mono leading-none font-bold tabular-nums transition-colors duration-500 [text-shadow:0_1px_3px_rgb(0_0_0/0.9)] ${size} ${
        onTrack ? 'text-emerald-400' : 'text-red-500'
      }`}
    >
      {target}
    </span>
  );
}
