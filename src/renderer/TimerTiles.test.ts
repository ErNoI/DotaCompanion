import { describe, expect, it } from 'vitest';
import sample from '../../fixtures/gsi-in-game.json';
import { GameTracker } from '../shared/gameTracker';
import type { GsiPayload } from '../shared/gsi';
import { roshanWindow } from '../shared/timerEngine';
import { dueTimers } from './TimerTiles';

const game = (clock: number) =>
  new GameTracker().update({
    ...(sample as unknown as GsiPayload),
    map: { ...(sample as unknown as GsiPayload).map, clock_time: clock },
  })!;

describe('dueTimers', () => {
  it('only shows timers inside their reminder window', () => {
    // At 2:47: stack 0:06 (window 10), lotus 0:13 (20), bounty and water 1:13.
    expect(dueTimers(game(167), [], {}).map((t) => t.id)).toEqual([
      'stack',
      'lotus',
    ]);
  });

  it('uses the reminder times from settings', () => {
    const ids = dueTimers(game(167), [], { bounty: 90, lotus: 10 }).map(
      (t) => t.id,
    );
    expect(ids).toEqual(['stack', 'bounty']);
  });

  it('leaves out unchecked timers', () => {
    expect(dueTimers(game(167), ['stack'], {}).map((t) => t.id)).toEqual([
      'lotus',
    ]);
  });

  it('shows Roshan before his window and while he may be up', () => {
    const roshan = roshanWindow(1200, 1); // window 28:00–31:00
    const at = (clock: number) =>
      dueTimers({ ...game(clock), upcoming: [], roshan }, [], {});
    expect(at(1660)).toEqual([]);
    expect(at(1675)).toMatchObject([{ id: 'roshan', secondsUntil: 5 }]);
    expect(at(1700)).toMatchObject([
      { id: 'roshan', label: 'Roshan may be up', secondsUntil: 160 },
    ]);
    expect(at(1860)).toEqual([]);
  });
});

describe('dueTimers stop after', () => {
  it('hides a timer once its stop minute has passed', () => {
    // At 2:47 lotus (3:00) is due. Stopping lotus after 2 min hides it.
    expect(dueTimers(game(167), [], {}, { lotus: 2 }).map((t) => t.id)).toEqual(
      ['stack'],
    );
  });

  it('still shows it up to the stop minute', () => {
    expect(dueTimers(game(167), [], {}, { lotus: 3 }).map((t) => t.id)).toEqual(
      ['stack', 'lotus'],
    );
  });
});
