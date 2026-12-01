import { createContext, useContext } from 'react';
import { formatClock } from '../shared/format';
import type { TileSize } from '../shared/preferences';

/** The icon size the user picked in settings. Every tile reads it. */
export const TileSizeContext = createContext<TileSize>('medium');

/**
 * Classes per size. Item slots and notifications use the same size, so
 * everything scales together. Written out in full so Tailwind finds them.
 */
const STYLES: Record<
  TileSize,
  { box: string; countdown: string; text: string }
> = {
  small: {
    box: 'size-14 rounded-lg border-[3px]',
    countdown: 'text-sm',
    text: 'text-xs',
  },
  medium: {
    box: 'size-[72px] rounded-xl border-[3px]',
    countdown: 'text-base',
    text: 'text-sm',
  },
  large: {
    box: 'size-24 rounded-xl border-4',
    countdown: 'text-xl',
    text: 'text-base',
  },
};

/**
 * A square tile: an icon (or short text when there's no icon), an optional
 * countdown, and a coloured border. Its size follows the icon size setting.
 */
export function Tile({
  icon,
  text,
  label,
  countdown,
  borderColor,
  dim = false,
}: {
  icon?: string;
  /** Shown instead of an icon. Keep it to a word or two. */
  text?: string;
  /** Tooltip and accessible name. */
  label: string;
  countdown?: number;
  borderColor: string;
  /** Grey and faded, for an item slot you don't need to act on. */
  dim?: boolean;
}) {
  const style = STYLES[useContext(TileSizeContext)];
  return (
    <div
      title={label}
      aria-label={label}
      className={`relative shrink-0 overflow-hidden bg-zinc-950/80 shadow transition-[border-color,opacity] duration-500 ${style.box} ${
        dim ? 'opacity-35' : ''
      }`}
      style={{ borderColor }}
    >
      {icon ? (
        <img
          src={icon}
          alt=""
          className={`size-full object-cover ${dim ? 'grayscale' : ''}`}
        />
      ) : (
        <span
          className={`grid size-full place-items-center px-1 text-center leading-tight font-semibold ${style.text}`}
        >
          {text}
        </span>
      )}
      {countdown !== undefined && (
        <span
          className={`absolute inset-x-0 bottom-0 bg-black/70 py-0.5 text-center font-mono font-bold tabular-nums ${style.countdown}`}
        >
          {countdown >= 60 ? formatClock(countdown) : Math.ceil(countdown)}
        </span>
      )}
    </div>
  );
}

/** Green when there's plenty of time, through yellow, to red when it's due. */
export function urgencyColor(
  secondsUntil: number,
  windowSeconds: number,
): string {
  const remaining = Math.min(
    1,
    Math.max(0, secondsUntil / Math.max(1, windowSeconds)),
  );
  return `hsl(${Math.round(120 * remaining)} 85% 50%)`;
}
