import type { GameSnapshot } from '../shared/gameTracker';
import tpIcon from './assets/TP.png';
import wardIcon from './assets/Ward.jpg';
import { Tile } from './Tile';

/**
 * Item reminder tiles. Each one only appears when you should act on it:
 * wards when the shop has them in stock and you carry none, TP when you
 * don't have one.
 */
export function ItemTiles({
  game,
  hiddenTimers,
}: {
  game: GameSnapshot;
  hiddenTimers: readonly string[];
}) {
  const { items } = game;
  const showWard = items.wardRestockSeconds === 0 && !items.hasObserverWard;
  const showTp = !items.hasTeleport && !hiddenTimers.includes('tp');
  return (
    <>
      {showWard && (
        <Tile
          icon={wardIcon}
          label="Observer wards in stock"
          borderColor="rgb(9 9 11 / 0.7)"
        />
      )}
      {showTp && (
        <Tile
          icon={tpIcon}
          label="No TP scroll"
          borderColor="rgb(239 68 68)"
          dim
        />
      )}
    </>
  );
}
