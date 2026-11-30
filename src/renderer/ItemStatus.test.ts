import { describe, expect, it } from 'vitest';
import type { GameSnapshot } from '../shared/gameTracker';
import { itemSlots } from './ItemStatus';

const items = (
  patch: Partial<GameSnapshot['items']> = {},
): GameSnapshot['items'] => ({
  hasTeleport: true,
  hasObserverWard: true,
  hasSentryWard: true,
  hasSmoke: true,
  teleportCooldown: 0,
  neutralSlotEmpty: false,
  neutralCooldown: 0,
  neutralTier: 1,
  wardRestockSeconds: 0,
  ...patch,
});

const summary = (slots: ReturnType<typeof itemSlots>) =>
  slots.map((s) => `${s.id}:${s.state}`);

describe('itemSlots', () => {
  it('only has the TP slot outside support mode', () => {
    expect(summary(itemSlots(items(), [], false))).toEqual(['tp:ok']);
  });

  it('keeps every slot in the same order, whether you have the item or not', () => {
    const full = summary(itemSlots(items(), [], true));
    const empty = summary(
      itemSlots(
        items({
          hasTeleport: false,
          hasObserverWard: false,
          hasSentryWard: false,
          hasSmoke: false,
        }),
        [],
        true,
      ),
    );
    expect(full).toEqual(['tp:ok', 'observer:ok', 'sentry:ok', 'smoke:ok']);
    expect(empty).toEqual([
      'tp:missing',
      'observer:missing',
      'sentry:missing',
      'smoke:missing',
    ]);
  });

  it('shows the restock countdown when you have no wards and the shop is sold out', () => {
    const [, observer] = itemSlots(
      items({ hasObserverWard: false, wardRestockSeconds: 75 }),
      [],
      true,
    );
    expect(observer).toMatchObject({ state: 'restock', countdown: 75 });
  });

  it('ignores the restock when you already carry wards', () => {
    const [, observer] = itemSlots(items({ wardRestockSeconds: 75 }), [], true);
    expect(observer).toMatchObject({ state: 'ok', countdown: undefined });
  });

  it('drops the TP slot when its reminder is unchecked', () => {
    expect(summary(itemSlots(items(), ['tp'], true))[0]).toBe('observer:ok');
  });
});
