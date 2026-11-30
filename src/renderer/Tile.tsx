import { formatClock } from '../shared/format';

/**
 * A big square tile: an icon (or short text when there's no icon), an
 * optional countdown, and a coloured border.
 */
export function Tile({
  icon,
  text,
  label,
  countdown,
  borderColor,
  dim = false,
  size = 'large',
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
  /** 'small' is for the fixed item slots, so they read differently from timers. */
  size?: 'large' | 'small';
}) {
  const small = size === 'small';
  return (
    <div
      title={label}
      aria-label={label}
      className={`relative shrink-0 overflow-hidden bg-zinc-950/80 shadow transition-[border-color,opacity] duration-500 ${
        small
          ? 'size-16 rounded-lg border-[3px]'
          : 'size-24 rounded-xl border-4'
      } ${dim ? 'opacity-35' : ''}`}
      style={{ borderColor }}
    >
      {icon ? (
        <img
          src={icon}
          alt=""
          className={`size-full object-cover ${dim ? 'grayscale' : ''}`}
        />
      ) : (
        <span className="grid size-full place-items-center px-1 text-center text-base leading-tight font-semibold">
          {text}
        </span>
      )}
      {countdown !== undefined && (
        <span
          className={`absolute inset-x-0 bottom-0 bg-black/70 py-0.5 text-center font-mono font-bold tabular-nums ${
            small ? 'text-sm' : 'text-xl'
          }`}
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
