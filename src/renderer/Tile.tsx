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
}: {
  icon?: string;
  /** Shown instead of an icon. Keep it to a word or two. */
  text?: string;
  /** Tooltip and accessible name. */
  label: string;
  countdown?: number;
  borderColor: string;
  dim?: boolean;
}) {
  return (
    <div
      title={label}
      aria-label={label}
      className="relative size-24 shrink-0 overflow-hidden rounded-xl border-4 bg-zinc-950/80 shadow transition-[border-color] duration-500"
      style={{ borderColor }}
    >
      {icon ? (
        <img
          src={icon}
          alt=""
          className={`size-full object-cover ${dim ? 'opacity-60' : ''}`}
        />
      ) : (
        <span className="grid size-full place-items-center px-1 text-center text-base leading-tight font-semibold">
          {text}
        </span>
      )}
      {countdown !== undefined && (
        <span className="absolute inset-x-0 bottom-0 bg-black/70 py-0.5 text-center font-mono text-xl font-bold tabular-nums">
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
