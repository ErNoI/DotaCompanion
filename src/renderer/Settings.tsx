import type { AppState } from '../shared/ipc';
import { VOICE_ITEMS } from '../shared/preferences';
import { speak } from './useVoice';

const api = window.dotaCompanion;

export function Settings({ state }: { state: AppState }) {
  const { voice } = state.preferences;
  const { hotkey, hotkeyRegistered } = state.overlay;
  const muted = new Set(voice.muted);

  const toggleMuted = (id: string) => {
    const next = new Set(muted);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    void api.setPreferences({ voice: { muted: [...next] } });
  };

  return (
    <div className="flex flex-col gap-5 text-sm">
      <section className="flex flex-col gap-2">
        <h2 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
          Overlay
        </h2>
        <button
          type="button"
          disabled={!hotkeyRegistered}
          onClick={() => void api.setPreferences({ clickThrough: true })}
          className="rounded-md bg-white/10 px-3 py-2 text-left hover:bg-white/15 disabled:opacity-50"
        >
          Lock overlay so clicks go through to the game
        </button>
        <p className="text-zinc-400">
          {hotkeyRegistered
            ? `Press ${hotkey} to lock or unlock at any time, even in game.`
            : `${hotkey} is used by another app, so locking is turned off.`}
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
          Voice
        </h2>
        <label className="flex items-center justify-between">
          <span>Read out timers</span>
          <input
            type="checkbox"
            checked={voice.enabled}
            onChange={(e) =>
              void api.setPreferences({ voice: { enabled: e.target.checked } })
            }
            className="size-4 accent-amber-400"
          />
        </label>
        <label className="flex items-center gap-3">
          <span className="shrink-0">Volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={voice.volume}
            disabled={!voice.enabled}
            onChange={(e) =>
              void api.setPreferences({
                voice: { volume: Number(e.target.value) },
              })
            }
            className="w-full accent-amber-400"
          />
        </label>
        <button
          type="button"
          onClick={() => speak('Bounty runes in 30 seconds', voice.volume)}
          className="self-start rounded-md bg-white/10 px-3 py-1.5 hover:bg-white/15"
        >
          Test voice
        </button>

        <ul
          className={`flex flex-col gap-1 ${voice.enabled ? '' : 'opacity-50'}`}
        >
          {VOICE_ITEMS.map((item) => (
            <li key={item.id}>
              <label className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-white/5">
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={!muted.has(item.id)}
                  disabled={!voice.enabled}
                  onChange={() => toggleMuted(item.id)}
                  className="size-4 accent-amber-400"
                />
              </label>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
