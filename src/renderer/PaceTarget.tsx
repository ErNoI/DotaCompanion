import { useContext } from 'react';
import type { LastHitPace } from '../shared/pace';
import type { TileSize } from '../shared/preferences';
import { TileSizeContext } from './Tile';

/** Text size per icon size, so it scales with the rest of the overlay. */
const TEXT: Record<TileSize, { number: string; label: string }> = {
  small: { number: 'text-lg', label: 'text-[9px]' },
  medium: { number: 'text-2xl', label: 'text-[10px]' },
  large: { number: 'text-3xl', label: 'text-xs' },
};

/**
 * Two labelled numbers: your last hits, and the target for this point in the
 * game. Your number is green when you're on target and red when you're below.
 */
export function PaceTarget({ pace }: { pace: LastHitPace }) {
  const size = TEXT[useContext(TileSizeContext)];
  const { lastHits, target, onTrack } = pace;
  const label = `${lastHits} last hits, target ${target} by now`;

  return (
    <div
      title={label}
      aria-label={label}
      className="flex shrink-0 items-stretch gap-2.5 px-1 leading-none [text-shadow:0_1px_3px_rgb(0_0_0/0.9)]"
    >
      <Stat
        label="Last hits"
        labelSize={size.label}
        numberClass={`${size.number} transition-colors duration-500 ${
          onTrack ? 'text-emerald-400' : 'text-red-500'
        }`}
        value={lastHits}
      />
      <span className="w-px bg-white/15" aria-hidden="true" />
      <Stat
        label="Target"
        labelSize={size.label}
        numberClass={`${size.number} text-zinc-200`}
        value={target}
      />
    </div>
  );
}

function Stat({
  label,
  labelSize,
  numberClass,
  value,
}: {
  label: string;
  labelSize: string;
  numberClass: string;
  value: number;
}) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span
        className={`font-semibold tracking-wide whitespace-nowrap text-zinc-400 uppercase ${labelSize}`}
      >
        {label}
      </span>
      <span className={`font-mono font-bold tabular-nums ${numberClass}`}>
        {value}
      </span>
    </div>
  );
}
