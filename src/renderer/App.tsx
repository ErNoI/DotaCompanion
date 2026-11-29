import { useEffect, useState } from 'react';
import { formatClock } from '../shared/format';
import type { GameSnapshot } from '../shared/gameTracker';
import type { AppState, InstallResult } from '../shared/ipc';
import { DEFAULT_PREFERENCES } from '../shared/preferences';
import { Settings } from './Settings';
import { useVoiceAnnouncements } from './useVoice';

const api = window.dotaCompanion;

export function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  useVoiceAnnouncements(
    state?.game ?? null,
    state?.preferences.voice ?? DEFAULT_PREFERENCES.voice,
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
    <div
      className={`flex h-screen flex-col overflow-hidden rounded-xl border text-zinc-100 shadow-2xl ${
        locked
          ? 'border-transparent bg-zinc-950/60'
          : 'border-white/10 bg-zinc-950/85'
      }`}
    >
      <TitleBar
        state={state}
        showSettings={showSettings}
        onToggleSettings={() => setShowSettings((v) => !v)}
      />
      <main className="flex-1 overflow-y-auto px-4 pb-4">
        {state === null ? null : showSettings && !locked ? (
          <Settings state={state} />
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
    <header className="drag flex items-center gap-2 px-4 py-2.5">
      <span
        className={`size-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-zinc-600'}`}
        title={connected ? 'Receiving data from Dota 2' : 'No data from Dota 2'}
      />
      <span className="text-xs font-semibold tracking-wide text-zinc-400">
        DotaCompanion
      </span>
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
    <div className="flex flex-col gap-3">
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
        <Game game={state.game} />
      ) : (
        <p className="py-8 text-center text-sm text-zinc-400">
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
    <section className="flex flex-col gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm">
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

function Game({ game }: { game: GameSnapshot }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <span className="font-mono text-4xl font-semibold tabular-nums">
          {formatClock(game.clockTime)}
        </span>
        <span className="text-sm text-zinc-400">
          {game.daytime ? 'Day' : 'Night'}
          {game.nextDayNightSwitch !== null &&
            ` · ${formatClock(game.nextDayNightSwitch - game.clockTime)}`}
        </span>
      </div>
      <p className="text-sm text-zinc-400">
        {game.paused ? 'Paused' : game.phaseText}
      </p>

      {game.roshan && game.clockTime < game.roshan.latest && (
        <div className="rounded-lg bg-white/5 px-3 py-2 text-sm">
          Roshan {formatClock(game.roshan.earliest)}–
          {formatClock(game.roshan.latest)}
          {game.clockTime < game.roshan.aegisExpiresAt &&
            ` · Aegis expires ${formatClock(game.roshan.aegisExpiresAt)}`}
        </div>
      )}

      {game.upcoming.length > 0 && (
        <ul className="flex flex-col gap-1">
          {game.upcoming.map((event) => (
            <li
              key={event.id}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${
                event.isSoon ? 'bg-amber-400/15 text-amber-100' : 'bg-white/5'
              }`}
            >
              <span>{event.label}</span>
              <span className="font-mono tabular-nums">
                {formatClock(event.secondsUntil)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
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
