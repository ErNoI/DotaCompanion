import type { GameSnapshot } from '../shared/gameTracker';
import tpIcon from './assets/TP.png';
import wardIcon from './assets/Ward.jpg';

/**
 * Item reminders as a column of tiles. Each tile only appears when you should
 * act on it: wards when the shop has them in stock and you carry none, TP
 * when you don't have one.
 */
export function ItemStatus({
  game,
  hiddenTimers,
}: {
  game: GameSnapshot;
  hiddenTimers: readonly string[];
}) {
  const { items } = game;
  const showWard = items.wardRestockSeconds === 0 && !items.hasObserverWard;
  const showTp = !items.hasTeleport && !hiddenTimers.includes('tp');
  if (!showWard && !showTp) return null;
  return (
    <div className="flex shrink-0 flex-col gap-1.5">
      {showWard && <ItemTile icon={wardIcon} label="Observer wards in stock" />}
      {showTp && <ItemTile icon={tpIcon} label="No TP scroll" missing />}
    </div>
  );
}

function ItemTile({
  icon,
  label,
  missing = false,
}: {
  icon: string;
  label: string;
  missing?: boolean;
}) {
  return (
    <div
      title={label}
      aria-label={label}
      className={`relative size-24 overflow-hidden rounded-xl border-4 bg-zinc-950/70 shadow ${
        missing ? 'border-red-500' : 'border-zinc-950/70'
      }`}
    >
      <img
        src={icon}
        alt=""
        className={`size-full object-cover ${missing ? 'opacity-60' : ''}`}
      />
    </div>
  );
}
