import type { GameSnapshot } from '../shared/gameTracker';
import sentryIcon from './assets/SentryWard.webp';
import smokeIcon from './assets/smoke.webp';
import tpIcon from './assets/TP.png';
import wardIcon from './assets/Ward.jpg';
import type { LastHitPace } from '../shared/pace';
import { PaceTarget } from './PaceTarget';
import { Tile } from './Tile';

/** 'ok': you have it. 'missing': go buy it. 'restock': missing, but the shop is sold out for now. */
export type SlotState = 'ok' | 'missing' | 'restock';

export interface ItemSlot {
  id: 'tp' | 'observer' | 'sentry' | 'smoke';
  icon: string;
  label: string;
  state: SlotState;
  /** Seconds until the shop restocks, for 'restock'. */
  countdown?: number;
}

const BORDER: Record<SlotState, string> = {
  ok: 'transparent',
  missing: 'rgb(239 68 68)',
  restock: 'rgb(251 191 36)',
};

/**
 * The fixed item slots, always in the same order so each item has its own
 * spot: TP, then observer ward, sentry and smoke in support mode. Unchecking
 * the TP reminder in settings removes its slot.
 */
export function itemSlots(
  items: GameSnapshot['items'],
  hiddenTimers: readonly string[],
  supportMode: boolean,
): ItemSlot[] {
  const slots: ItemSlot[] = [];
  const has = (ok: boolean): SlotState => (ok ? 'ok' : 'missing');

  if (!hiddenTimers.includes('tp')) {
    slots.push({
      id: 'tp',
      icon: tpIcon,
      label: 'TP scroll',
      state: has(items.hasTeleport),
    });
  }
  if (supportMode) {
    const soldOut = items.wardRestockSeconds > 0;
    slots.push(
      {
        id: 'observer',
        icon: wardIcon,
        label: 'Observer wards',
        state: items.hasObserverWard ? 'ok' : soldOut ? 'restock' : 'missing',
        countdown:
          !items.hasObserverWard && soldOut
            ? items.wardRestockSeconds
            : undefined,
      },
      {
        id: 'sentry',
        icon: sentryIcon,
        label: 'Sentry wards',
        state: has(items.hasSentryWard),
      },
      {
        id: 'smoke',
        icon: smokeIcon,
        label: 'Smoke of Deceit',
        state: has(items.hasSmoke),
      },
    );
  }
  return slots;
}

const STATUS_TEXT: Record<SlotState, string> = {
  ok: 'you have it',
  missing: 'missing',
  restock: 'sold out, restocking',
};

/**
 * The top bar: your last hits against the target, then the item slots in a
 * fixed order. Faded means you have it; a red border means you don't.
 * Mirrored puts it in reverse, so the last hits sit against the right edge.
 */
export function StatusBar({
  pace,
  slots,
  mirrored,
}: {
  pace: LastHitPace | null;
  slots: readonly ItemSlot[];
  mirrored: boolean;
}) {
  if (!pace && slots.length === 0) return null;
  return (
    <section
      aria-label="Last hits and items"
      className={`flex shrink-0 items-center gap-1.5 rounded-xl bg-zinc-950/60 p-1.5 ${
        mirrored ? 'flex-row-reverse' : ''
      }`}
    >
      {pace && <PaceTarget pace={pace} />}
      {slots.map((slot) => (
        <Tile
          key={slot.id}
          icon={slot.icon}
          label={`${slot.label}: ${STATUS_TEXT[slot.state]}`}
          borderColor={BORDER[slot.state]}
          countdown={slot.countdown}
          dim={slot.state === 'ok'}
        />
      ))}
    </section>
  );
}
