import { useEffect, useState } from 'react';
import type { GameSnapshot } from '../shared/gameTracker';
import type { AppState, InstallResult } from '../shared/ipc';
import { lastHitPace } from '../shared/pace';
import { DEFAULT_PREFERENCES, type Preferences } from '../shared/preferences';
import logo from './assets/logo.png';
import { itemSlots, StatusBar } from './ItemStatus';
import { OverlayLayout } from './OverlayLayout';
import { PREVIEW_SECONDS, PreviewTiles } from './PreviewTiles';
import { Settings } from './Settings';
import { TileSizeContext } from './Tile';
import { dueTimers, TimerTiles } from './TimerTiles';
import { useVoiceAnnouncements } from './useVoice';

const api = window.dotaCompanion;

export function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [preview, setPreview] = useState<{
    count: number;
    startedAt: number;
  } | null>(null);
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

  // The preview closes itself, so it never lingers into a real match.
  useEffect(() => {
    if (!preview) return;
    const id = window.setTimeout(
      () => setPreview(null),
      PREVIEW_SECONDS * 1000,
    );
    return () => window.clearTimeout(id);
  }, [preview]);

  const startPreview = (count: number) => {
    setShowSettings(false);
    setPreview({ count, startedAt: Date.now() });
  };

  return (
    <div className="flex h-screen flex-col gap-1.5 overflow-hidden p-1.5 text-zinc-100">
      <TitleBar
        state={state}
        showSettings={showSettings}
        onToggleSettings={() => {
          setPreview(null);
          setShowSettings((v) => !v);
        }}
      />
      <main className="min-h-0 flex-1 overflow-y-auto">
        <TileSizeContext.Provider
          value={state?.preferences.tileSize ?? DEFAULT_PREFERENCES.tileSize}
        >
          {state === null ? null : showSettings && !locked ? (
            <div className="rounded-lg bg-zinc-950/90 p-3">
              <Settings state={state} onPreview={startPreview} />
            </div>
          ) : preview ? (
            <PreviewTiles
              count={preview.count}
              startedAt={preview.startedAt}
              hiddenTimers={state.preferences.hiddenTimers}
              supportMode={state.preferences.supportMode}
              mirrored={state.preferences.mirrored}
              showNotifications={state.preferences.showNotifications}
              paceGoal={
                state.preferences.lastHitPace
                  ? state.preferences.lastHitGoal
                  : null
              }
              onStop={() => setPreview(null)}
            />
          ) : (
            <Body state={state} />
          )}
        </TileSizeContext.Provider>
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
      <img src={logo} alt="" className="-my-1 size-6 shrink-0" />
      <span className="text-xs font-semibold tracking-wide text-zinc-400">
        DotaCompanion
      </span>
      <span
        className={`size-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-zinc-600'}`}
        title={connected ? 'Receiving data from Dota 2' : 'No data from Dota 2'}
      />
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
      {state && (
        <ProfilePicker preferences={state.preferences} locked={locked} />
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

/**
 * Picks the active profile. While locked the overlay can't be clicked, so it
 * just shows the profile name.
 */
function ProfilePicker({
  preferences,
  locked,
}: {
  preferences: Preferences;
  locked: boolean;
}) {
  const active = preferences.profiles.find(
    (p) => p.id === preferences.activeProfileId,
  );
  if (locked) {
    return (
      <span className="truncate text-xs font-medium text-amber-200/80">
        {active?.name}
      </span>
    );
  }
  return (
    <select
      value={preferences.activeProfileId}
      onChange={(e) =>
        void api.setPreferences({ activeProfileId: e.target.value })
      }
      aria-label="Profile"
      title="Switch profile"
      className="no-drag max-w-32 min-w-0 truncate rounded-full bg-amber-400/15 px-2 py-0.5 text-xs font-medium text-amber-200 outline-none hover:bg-amber-400/25 focus:ring-1 focus:ring-amber-400"
    >
      {preferences.profiles.map((p) => (
        <option key={p.id} value={p.id} className="bg-zinc-900 text-zinc-100">
          {p.name}
        </option>
      ))}
    </select>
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
  // The setup box closes as soon as the cfg is written, so the confirmation lives here.
  const [justInstalled, setJustInstalled] = useState(false);
  const config = state.gsiConfig;
  return (
    <div className="flex flex-col gap-1.5">
      {state.server.status === 'error' && (
        <Notice tone="error">
          Can't receive game data. {state.server.message}
        </Notice>
      )}
      {(config.status === 'missing' || config.status === 'outdated') && (
        <GsiSetup config={config} onInstalled={() => setJustInstalled(true)} />
      )}
      {justInstalled &&
        config.status === 'installed' &&
        state.connection !== 'connected' && (
          <p className="rounded-lg border border-emerald-400/30 bg-zinc-950/90 px-3 py-2 text-sm text-emerald-300">
            All set! If Dota 2 is open, close it and start it again.
          </p>
        )}
      {state.game ? (
        <OverlayLayout
          mirrored={state.preferences.mirrored}
          status={
            // Last hits and what you're missing: fixed spots, so each item is always in the same place.
            showsItems(state.game) && (
              <StatusBar
                mirrored={state.preferences.mirrored}
                pace={
                  showsPace(state.game, state.preferences)
                    ? lastHitPace(
                        state.game.lastHits,
                        state.game.clockTime,
                        state.preferences.lastHitGoal,
                      )
                    : null
                }
                slots={itemSlots(
                  state.game.items,
                  state.preferences.hiddenTimers,
                  state.preferences.supportMode,
                )}
              />
            )
          }
          // What's happening: timers, soonest first.
          notifications={
            state.preferences.showNotifications ? (
              <TimerTiles
                timers={dueTimers(
                  state.game,
                  state.preferences.hiddenTimers,
                  state.preferences.reminderSeconds,
                  state.preferences.stopAfterMinutes,
                )}
              />
            ) : null
          }
        />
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

type SetupConfig = Extract<
  AppState['gsiConfig'],
  { status: 'missing' | 'outdated' }
>;

function GsiSetup({
  config,
  onInstalled,
}: {
  config: SetupConfig;
  onInstalled: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<InstallResult | null>(null);

  const outdated = config.status === 'outdated';
  const installDir = config.installDir;
  // If the search came up empty (at startup or on Set up), picking a folder is the only way forward.
  const found = installDir !== null && result?.status !== 'not-found';

  const run = async (fn: () => Promise<InstallResult>) => {
    setBusy(true);
    try {
      const next = await fn();
      setResult(next);
      if (next.status === 'installed') onInstalled();
    } finally {
      setBusy(false);
    }
  };

  const pickFolder = () => run(api.installGsiManual);

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-amber-400/30 bg-zinc-950/90 p-3 text-sm">
      <h2 className="font-semibold text-amber-200">
        {outdated ? 'Quick fix needed' : 'One-time setup'}
      </h2>
      <p className="text-zinc-300">
        {outdated
          ? "This app can't see your matches right now because its setup file is out of date. Update it and everything will work again."
          : "Dota 2 shares what's happening in your match, like the game clock and your items, only with programs that have a small setup file. This adds one for this app. It doesn't change anything in your game."}
      </p>

      {found ? (
        <>
          <p className="text-zinc-400">
            We found Dota 2 here:
            <span className="mt-0.5 block break-all font-mono text-xs text-zinc-200">
              {installDir}
            </span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => run(api.installGsiAuto)}
              className="rounded-md bg-amber-400 px-3 py-1.5 font-medium text-zinc-950 hover:bg-amber-300 disabled:opacity-50"
            >
              {outdated ? 'Update' : 'Set up'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={pickFolder}
              className="text-xs text-zinc-400 underline-offset-2 hover:text-zinc-200 hover:underline disabled:opacity-50"
            >
              Not the right place? Show us where it is
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-zinc-400">
            We couldn't find Dota 2 on this computer. Show us where it is by
            picking the folder called{' '}
            <span className="text-zinc-200">dota 2 beta</span>. You'll usually
            find it in{' '}
            <span className="text-zinc-200">Steam › steamapps › common</span>.
          </p>
          <div>
            <button
              type="button"
              disabled={busy}
              onClick={pickFolder}
              className="rounded-md bg-amber-400 px-3 py-1.5 font-medium text-zinc-950 hover:bg-amber-300 disabled:opacity-50"
            >
              Find Dota 2 folder…
            </button>
          </div>
        </>
      )}

      {result?.status === 'error' && (
        <p className="text-red-300">{result.message}</p>
      )}
    </section>
  );
}

/** The last-hit target shows during the match, when the profile has it on. */
function showsPace(game: GameSnapshot, preferences: Preferences): boolean {
  return game.inProgress && preferences.lastHitPace;
}

/** Items only matter once you're on the map. */
function showsItems(game: GameSnapshot): boolean {
  return game.inProgress || game.gameState === 'DOTA_GAMERULES_STATE_PRE_GAME';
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
