import { useEffect, useState } from 'react';
import { formatClock } from '../shared/format';
import type { GameSnapshot } from '../shared/gameTracker';
import type { AppState, InstallResult } from '../shared/ipc';
import { DEFAULT_PREFERENCES } from '../shared/preferences';
import { ItemStatus } from './ItemStatus';
import { Settings } from './Settings';
import { useVoiceAnnouncements } from './useVoice';

const api = window.dotaCompanion;

export function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  useVoiceAnnouncements(
    state?.game ?? null,
    state?.preferences ?? DEFAULT_PREFERENCES,
  );
  const locked = state?.preferences.clickThrough ?? false;

  useEffect(() => {
    let active = true;
    void api.getState().then((s) => active && setState(s));
    const unsubscribe = api.onStateChanged(setState);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return (
    <div className="flex h-screen flex-col gap-1.5 overflow-hidden p-1.5 text-zinc-100">
      <TitleBar
        state={state}
        showSettings={showSettings}
        onToggleSettings={() => setShowSettings((v) => !v)}
      />
      <main className="min-h-0 flex-1 overflow-y-auto">
        {state === null ? null : showSettings && !locked ? (
          <div className="rounded-lg bg-zinc-950/90 p-3">
            <Settings state={state} />
          </div>
        ) : (
          <Body state={state} />
        )}
      </main>
    </div>
  );
}

function TitleBar({
  state,
  showSettings,
  onToggleSettings,
}: {
  state: AppState | null;
  showSettings: boolean;
  onToggleSettings: () => void;
}) {
  const connected = state?.connection === 'connected';
  const locked = state?.preferences.clickThrough ?? false;
  const canLock = state?.overlay.hotkeyRegistered ?? false;
  return (
    <header
      className={`drag flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 ${
        locked ? 'bg-zinc-950/40' : 'bg-zinc-950/80'
      }`}
    >
      <span
        className={`size-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-zinc-600'}`}
        title={connected ? 'Receiving data from Dota 2' : 'No data from Dota 2'}
      />
      <span className="text-xs font-semibold tracking-wide text-zinc-400">
        DotaCompanion
      </span>
      {state && !state.preferences.voice.enabled && (
        <button
          type="button"
          disabled={locked}
          onClick={() => void api.setPreferences({ voice: { enabled: true } })}
          title={`Voice muted. Click or press ${state.overlay.muteHotkey} to unmute.`}
          className="no-drag flex items-center gap-1 rounded px-1 text-xs text-red-300 enabled:hover:bg-white/10"
        >
          <MutedIcon />
          Muted
        </button>
      )}
      {locked ? (
        <span className="ml-auto text-xs text-zinc-500">
          {state?.overlay.hotkey} to unlock
        </span>
      ) : (
        <div className="no-drag ml-auto flex gap-1">
          {canLock && (
            <WindowButton
              label={`Lock: clicks go through to the game (${state?.overlay.hotkey})`}
              onClick={() => void api.setPreferences({ clickThrough: true })}
            >
              <LockIcon />
            </WindowButton>
          )}
          <WindowButton
            label={showSettings ? 'Back to timers' : 'Settings'}
            onClick={onToggleSettings}
            active={showSettings}
          >
            <GearIcon />
          </WindowButton>
          <WindowButton label="Minimize" onClick={api.minimizeWindow}>
            –
          </WindowButton>
          <WindowButton label="Close" onClick={api.closeWindow}>
            ×
          </WindowButton>
        </div>
      )}
    </header>
  );
}

function WindowButton(props: {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      onClick={props.onClick}
      className={`grid size-6 place-items-center rounded hover:bg-white/10 hover:text-zinc-100 ${
        props.active ? 'bg-white/10 text-zinc-100' : 'text-zinc-400'
      }`}
    >
      {props.children}
    </button>
  );
}

function Body({ state }: { state: AppState }) {
  return (
    <div className="flex flex-col gap-1.5">
      {state.server.status === 'error' && (
        <Notice tone="error">
          Can't receive game data. {state.server.message}
        </Notice>
      )}
      {(state.gsiConfig.status === 'missing' ||
        state.gsiConfig.status === 'outdated') && (
        <GsiSetup outdated={state.gsiConfig.status === 'outdated'} />
      )}
      {state.game ? (
        <div className="flex items-start gap-1.5">
          {showsItems(state.game) && (
            <ItemStatus
              game={state.game}
              hiddenTimers={state.preferences.hiddenTimers}
            />
          )}
          <div className="min-w-0 flex-1">
            <Game
              game={state.game}
              hiddenTimers={state.preferences.hiddenTimers}
            />
          </div>
        </div>
      ) : (
        <p className="rounded-lg bg-zinc-950/70 px-3 py-2 text-sm text-zinc-300">
          {state.connection === 'stale'
            ? 'Dota 2 stopped sending data.'
            : 'Waiting for a Dota 2 match…'}
        </p>
      )}
    </div>
  );
}

function GsiSetup({ outdated }: { outdated: boolean }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<InstallResult | null>(null);

  const run = async (fn: () => Promise<InstallResult>) => {
    setBusy(true);
    try {
      setResult(await fn());
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-amber-400/30 bg-zinc-950/90 p-3 text-sm">
      <p>
        {outdated
          ? 'The Dota 2 config file is out of date. Reinstall it so the app gets game data.'
          : 'Dota 2 needs a config file before it sends game data to this app.'}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => run(api.installGsiAuto)}
          className="rounded-md bg-amber-400 px-3 py-1.5 font-medium text-zinc-950 hover:bg-amber-300 disabled:opacity-50"
        >
          {outdated ? 'Reinstall' : 'Install'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => run(api.installGsiManual)}
          className="rounded-md px-3 py-1.5 text-amber-200 hover:bg-white/10 disabled:opacity-50"
        >
          Choose folder…
        </button>
      </div>
      {result?.status === 'not-found' && (
        <p className="text-amber-200">
          Couldn't find Dota 2 automatically. Use "Choose folder…" and pick the
          "dota 2 beta" folder.
        </p>
      )}
      {result?.status === 'error' && (
        <p className="text-red-300">{result.message}</p>
      )}
      {result?.status === 'installed' && (
        <p className="text-emerald-300">
          Installed. Restart Dota 2 if it's running.
        </p>
      )}
    </section>
  );
}

/** Items only matter once you're on the map. */
function showsItems(game: GameSnapshot): boolean {
  return game.inProgress || game.gameState === 'DOTA_GAMERULES_STATE_PRE_GAME';
}

interface TimerRowData {
  id: string;
  label: string;
  secondsUntil: number;
  windowSeconds: number;
}

/** Roshan as a timer row: counts down to the start of his window, then to its end. */
function roshanRow(game: GameSnapshot): TimerRowData | null {
  const rosh = game.roshan;
  const clock = game.clockTime;
  if (!rosh || clock >= rosh.latest) return null;
  return clock < rosh.earliest
    ? {
        id: 'roshan',
        label: 'Roshan',
        secondsUntil: rosh.earliest - clock,
        windowSeconds: rosh.earliest - rosh.killedAt,
      }
    : {
        id: 'roshan',
        label: 'Roshan may be up',
        secondsUntil: rosh.latest - clock,
        windowSeconds: rosh.latest - rosh.earliest,
      };
}

function Game({
  game,
  hiddenTimers,
}: {
  game: GameSnapshot;
  hiddenTimers: readonly string[];
}) {
  const hidden = new Set(hiddenTimers);
  const rosh = roshanRow(game);
  const rows: TimerRowData[] = [...game.upcoming, ...(rosh ? [rosh] : [])]
    .filter((row) => !hidden.has(row.id))
    .sort((a, b) => a.secondsUntil - b.secondsUntil);
  if (rows.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1.5">
      {rows.map((row) => (
        <TimerRow key={row.id} row={row} />
      ))}
    </ul>
  );
}

/** A bar that fills as the event gets closer and goes from green through yellow to red. */
function TimerRow({ row }: { row: TimerRowData }) {
  const remaining = Math.min(
    1,
    Math.max(0, row.secondsUntil / Math.max(1, row.windowSeconds)),
  );
  const hue = Math.round(120 * remaining);
  return (
    <li className="relative overflow-hidden rounded-lg bg-zinc-950/70 text-sm shadow">
      <div
        className="absolute inset-y-0 left-0 transition-[width,background-color] duration-500 ease-linear"
        style={{
          width: `${(1 - remaining) * 100}%`,
          backgroundColor: `hsl(${hue} 80% 42% / 0.75)`,
        }}
      />
      <div className="relative flex items-center justify-between px-3 py-1.5 [text-shadow:0_1px_2px_rgb(0_0_0/0.8)]">
        <span className="font-medium">{row.label}</span>
        <span className="font-mono tabular-nums">
          {formatClock(row.secondsUntil)}
        </span>
      </div>
    </li>
  );
}

function Notice({
  tone,
  children,
}: {
  tone: 'error';
  children: React.ReactNode;
}) {
  const styles =
    tone === 'error' ? 'border-red-400/30 bg-red-400/10 text-red-200' : '';
  return (
    <div className={`rounded-lg border p-3 text-sm ${styles}`}>{children}</div>
  );
}

function LockIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
    >
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
    >
      <circle cx="8" cy="8" r="2.25" />
      <path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" />
    </svg>
  );
}

function MutedIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
    >
      <path d="M2.5 6h2.5l3.5-3v10l-3.5-3h-2.5z" />
      <path d="M11 6l3.5 4M14.5 6L11 10" />
    </svg>
  );
}
