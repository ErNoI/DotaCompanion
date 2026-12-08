import { useEffect, useState } from 'react';
import type { AppState } from '../shared/ipc';
import {
  addProfilePatch,
  clampLastHitGoal,
  clampReminderSeconds,
  cleanProfileName,
  deleteProfilePatch,
  LAST_HIT_GOAL_LIMITS,
  MAX_PROFILES,
  PROFILE_NAME_MAX_LENGTH,
  renameProfilePatch,
  type Preferences,
  clampStopAfterMinutes,
  REMINDER_LIMITS,
  reminderSecondsFor,
  STOP_AFTER_LIMITS,
  stopAfterFor,
  TILE_SIZES,
  TIMER_ITEMS,
  type TileSize,
  type TimerItem,
} from '../shared/preferences';
import tpIcon from './assets/TP.png';
import { PREVIEW_SECONDS, SAMPLE_TIMERS } from './PreviewTiles';
import { Tile, urgencyColor } from './Tile';
import { ICONS } from './TimerTiles';
import { speak } from './useVoice';

const api = window.dotaCompanion;

export function Settings({
  state,
  onPreview,
}: {
  state: AppState;
  /** Closes settings and shows this many sample icons. */
  onPreview: (count: number) => void;
}) {
  const { voice, hiddenTimers, reminderSeconds, stopAfterMinutes } =
    state.preferences;
  const [previewCount, setPreviewCount] = useState(5);
  const { hotkey, hotkeyRegistered } = state.overlay;
  const hidden = new Set(hiddenTimers);

  /** Saves a reminder time. Going back to the default removes the override. */
  const setReminder = (item: TimerItem, seconds: number) => {
    const next = { ...reminderSeconds };
    if (seconds === item.defaultSeconds) delete next[item.id];
    else next[item.id] = seconds;
    void api.setPreferences({ reminderSeconds: next });
  };

  /** Saves a stop minute (null: all game). Going back to the default removes the override. */
  const setStopAfter = (item: TimerItem, minutes: number | null) => {
    const next = { ...stopAfterMinutes };
    if (minutes === item.defaultStopAfter) delete next[item.id];
    else next[item.id] = minutes;
    void api.setPreferences({ stopAfterMinutes: next });
  };

  const changed =
    Object.keys(reminderSeconds).length > 0 ||
    Object.keys(stopAfterMinutes).length > 0;

  const toggleTimer = (id: string) => {
    const next = new Set(hidden);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    void api.setPreferences({ hiddenTimers: [...next] });
  };

  return (
    <div className="flex flex-col gap-5 text-sm">
      <ProfileSection preferences={state.preferences} />

      <section className="flex flex-col gap-2">
        <Heading>Support mode</Heading>
        <label className="flex items-center justify-between gap-3">
          <span>
            Remind me to carry wards, sentries and smoke
            <span className="block text-xs text-zinc-400">
              Turn on in the profiles you use for support.
            </span>
          </span>
          <input
            type="checkbox"
            checked={state.preferences.supportMode}
            onChange={(e) =>
              void api.setPreferences({ supportMode: e.target.checked })
            }
            className="size-4 shrink-0 accent-amber-400"
          />
        </label>
      </section>

      <section className="flex flex-col gap-2">
        <Heading>Last-hit pace</Heading>
        <label className="flex items-center justify-between gap-3">
          <span>
            Show my last hits compared to a goal
            <span className="block text-xs text-zinc-400">
              Shows how many last hits you should have by now: green when you
              have that many, red when you're below.
            </span>
          </span>
          <input
            type="checkbox"
            checked={state.preferences.lastHitPace}
            onChange={(e) =>
              void api.setPreferences({ lastHitPace: e.target.checked })
            }
            className="size-4 shrink-0 accent-amber-400"
          />
        </label>
        <LastHitGoalInput
          value={state.preferences.lastHitGoal}
          disabled={!state.preferences.lastHitPace}
        />
      </section>

      <section className="flex flex-col gap-2">
        <Heading>Timers</Heading>
        <p className="text-zinc-400">
          Unchecked timers never show up or play. The seconds are how early the
          icon appears and the voice reminder plays. Fill in "stop after" to
          drop a timer later in the game, or leave it empty to keep it all game.
        </p>
        <ul className="flex flex-col gap-1">
          {TIMER_ITEMS.map((item) => {
            const enabled = !hidden.has(item.id);
            return (
              <li
                key={item.id}
                className="flex flex-col gap-1 rounded-md px-2 py-1 hover:bg-white/5"
              >
                <label className="flex min-w-0 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={() => toggleTimer(item.id)}
                    className="size-4 shrink-0 accent-amber-400"
                  />
                  <span
                    className={`truncate ${enabled ? '' : 'text-zinc-500'}`}
                  >
                    {item.label}
                  </span>
                </label>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-6">
                  <ReminderInput
                    item={item}
                    value={reminderSecondsFor(item.id, reminderSeconds)}
                    disabled={!enabled}
                    onChange={(seconds) => setReminder(item, seconds)}
                  />
                  {item.canStop && (
                    <StopAfterInput
                      item={item}
                      value={stopAfterFor(item.id, stopAfterMinutes)}
                      disabled={!enabled}
                      onChange={(minutes) => setStopAfter(item, minutes)}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {changed && (
          <button
            type="button"
            onClick={() =>
              void api.setPreferences({
                reminderSeconds: {},
                stopAfterMinutes: {},
              })
            }
            className="self-start rounded-md px-2 py-1 text-zinc-400 hover:bg-white/10 hover:text-zinc-100"
          >
            Reset times to default
          </button>
        )}
      </section>

      <p className="border-t border-white/10 pt-4 text-xs text-zinc-500">
        Shared by all profiles:
      </p>

      <section className="flex flex-col gap-2">
        <Heading>Overlay</Heading>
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
        <div className="grid grid-cols-[auto_1fr] items-center justify-items-start gap-x-3 gap-y-2">
          <IconSizePicker value={state.preferences.tileSize} />
          <LayoutPicker mirrored={state.preferences.mirrored} />
        </div>
        <IconSample mirrored={state.preferences.mirrored} />
        <label className="flex items-center justify-between gap-3">
          <span>
            Show timer notifications
            <span className="block text-xs text-zinc-400">
              Icons under your items for runes, Roshan and other timers. Voice
              reminders play either way.
            </span>
          </span>
          <input
            type="checkbox"
            checked={state.preferences.showNotifications}
            onChange={(e) =>
              void api.setPreferences({ showNotifications: e.target.checked })
            }
            className="size-4 shrink-0 accent-amber-400"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {state.preferences.showNotifications && (
            <>
              <span>Show</span>
              <select
                value={previewCount}
                onChange={(e) => setPreviewCount(Number(e.target.value))}
                aria-label="How many icons to preview"
                className="rounded bg-white/10 px-1.5 py-0.5 outline-none focus:ring-1 focus:ring-amber-400"
              >
                {SAMPLE_TIMERS.map((_, i) => (
                  <option key={i} value={i + 1} className="bg-zinc-900">
                    {i + 1}
                  </option>
                ))}
              </select>
              <span>sample notifications</span>
            </>
          )}
          <button
            type="button"
            onClick={() => onPreview(previewCount)}
            className="rounded-md bg-white/10 px-3 py-1.5 hover:bg-white/15"
          >
            Preview
          </button>
        </div>
        <p className="text-zinc-400">
          {state.preferences.showNotifications
            ? `Shows your last hits, item slots and that many notifications for ${PREVIEW_SECONDS} seconds.`
            : `Shows your last hits and item slots for ${PREVIEW_SECONDS} seconds.`}
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Heading>Voice</Heading>
        <label className="flex items-center justify-between">
          <span>
            Read out timers
            {state.overlay.muteHotkeyRegistered && (
              <span className="block text-xs text-zinc-400">
                {state.overlay.muteHotkey} mutes or unmutes at any time
              </span>
            )}
          </span>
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
          onClick={() => speak('Bounty runes in 20 seconds', voice.volume)}
          className="self-start rounded-md bg-white/10 px-3 py-1.5 hover:bg-white/15"
        >
          Test voice
        </button>
      </section>
    </div>
  );
}

/**
 * Pick, rename, add and delete profiles. A new profile starts as a copy of
 * the one you're on, so you only change what's different.
 */
function ProfileSection({ preferences }: { preferences: Preferences }) {
  const { profiles, activeProfileId } = preferences;
  const active = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];
  const [name, setName] = useState(active.name);
  useEffect(() => setName(active.name), [active.id, active.name]);

  const rename = () => {
    const cleaned = cleanProfileName(name, active.name);
    setName(cleaned);
    if (cleaned !== active.name) {
      void api.setPreferences(
        renameProfilePatch(preferences, active.id, cleaned),
      );
    }
  };

  const remove = () => {
    if (window.confirm(`Delete the profile "${active.name}"?`)) {
      void api.setPreferences(deleteProfilePatch(preferences, active.id));
    }
  };

  return (
    <section className="flex flex-col gap-2">
      <Heading>Profile</Heading>
      <div
        role="radiogroup"
        aria-label="Profile"
        className="flex flex-wrap gap-1"
      >
        {profiles.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={p.id === active.id}
            onClick={() => void api.setPreferences({ activeProfileId: p.id })}
            className={`rounded-full px-3 py-1 text-xs ${
              p.id === active.id
                ? 'bg-amber-400 font-medium text-zinc-950'
                : 'bg-white/10 text-zinc-300 hover:bg-white/15'
            }`}
          >
            {p.name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5">
          <span className="text-zinc-400">Name</span>
          <input
            type="text"
            value={name}
            maxLength={PROFILE_NAME_MAX_LENGTH}
            onChange={(e) => setName(e.target.value)}
            onBlur={rename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            className="w-36 rounded bg-white/10 px-1.5 py-0.5 outline-none focus:ring-1 focus:ring-amber-400"
          />
        </label>
        <button
          type="button"
          disabled={profiles.length >= MAX_PROFILES}
          onClick={() =>
            void api.setPreferences(
              addProfilePatch(preferences, `${active.name} copy`),
            )
          }
          title={
            profiles.length >= MAX_PROFILES
              ? `You can have up to ${MAX_PROFILES} profiles`
              : 'Make a new profile that starts as a copy of this one'
          }
          className="rounded-md bg-white/10 px-2.5 py-1 text-xs hover:bg-white/15 disabled:opacity-40"
        >
          New profile
        </button>
        <button
          type="button"
          disabled={profiles.length <= 1}
          onClick={remove}
          className="rounded-md px-2.5 py-1 text-xs text-zinc-400 hover:bg-white/10 hover:text-red-300 disabled:opacity-40"
        >
          Delete
        </button>
      </div>
      <p className="text-zinc-400">
        Support mode, last-hit pace and timers are saved in each profile. Switch
        profiles from the top of the overlay before your match.
      </p>
    </section>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
      {children}
    </h2>
  );
}

/**
 * Seconds field for a timer's reminder. Saves on blur or Enter, so typing
 * "45" doesn't get clamped after the first digit.
 */
function ReminderInput({
  item,
  value,
  disabled,
  onChange,
}: {
  item: TimerItem;
  value: number;
  disabled: boolean;
  onChange: (seconds: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  const commit = () => {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed) || draft.trim() === '') {
      setDraft(String(value));
      return;
    }
    const seconds = clampReminderSeconds(parsed);
    setDraft(String(seconds));
    if (seconds !== value) onChange(seconds);
  };

  const input = (
    <input
      type="number"
      inputMode="numeric"
      min={REMINDER_LIMITS.min}
      max={REMINDER_LIMITS.max}
      step={5}
      value={draft}
      disabled={disabled}
      aria-label={`${item.label}: reminder seconds`}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      className="w-12 rounded bg-white/10 px-1.5 py-0.5 text-right font-mono tabular-nums outline-none focus:ring-1 focus:ring-amber-400 disabled:opacity-40"
    />
  );

  return (
    <span
      className={`flex shrink-0 items-center gap-1 text-xs ${disabled ? 'text-zinc-600' : 'text-zinc-400'}`}
    >
      {item.reminder === 'every' ? <>every {input} s</> : <>{input} s before</>}
    </span>
  );
}

/**
 * Game minute after which a timer stops. Empty means it runs all game.
 * Saves on blur or Enter, like the reminder field.
 */
function StopAfterInput({
  item,
  value,
  disabled,
  onChange,
}: {
  item: TimerItem;
  value: number | null;
  disabled: boolean;
  onChange: (minutes: number | null) => void;
}) {
  const shown = value === null ? '' : String(value);
  const [draft, setDraft] = useState(shown);
  useEffect(() => setDraft(shown), [shown]);

  const commit = () => {
    if (draft.trim() === '') {
      if (value !== null) onChange(null);
      return;
    }
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(shown);
      return;
    }
    const minutes = clampStopAfterMinutes(parsed);
    setDraft(String(minutes));
    if (minutes !== value) onChange(minutes);
  };

  return (
    <span
      className={`flex shrink-0 items-center gap-1 text-xs ${disabled ? 'text-zinc-600' : 'text-zinc-400'}`}
    >
      stop after
      <input
        type="number"
        inputMode="numeric"
        min={STOP_AFTER_LIMITS.min}
        max={STOP_AFTER_LIMITS.max}
        step={5}
        value={draft}
        placeholder="–"
        disabled={disabled}
        aria-label={`${item.label}: stop after this many minutes, empty for all game`}
        title="Empty: keep this timer all game"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        className="w-12 rounded bg-white/10 px-1.5 py-0.5 text-right font-mono tabular-nums outline-none placeholder:text-zinc-500 focus:ring-1 focus:ring-amber-400 disabled:opacity-40"
      />
      min
    </span>
  );
}

/**
 * The last hits to have by 10:00. The goal keeps the same rate all game, so
 * 50 means 25 at 5:00 and 100 at 20:00. Saves on blur or Enter.
 */
function LastHitGoalInput({
  value,
  disabled,
}: {
  value: number;
  disabled: boolean;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  const commit = () => {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed) || draft.trim() === '') {
      setDraft(String(value));
      return;
    }
    const goal = clampLastHitGoal(parsed);
    setDraft(String(goal));
    if (goal !== value) void api.setPreferences({ lastHitGoal: goal });
  };

  return (
    <div
      className={`flex flex-col gap-1 ${disabled ? 'text-zinc-600' : 'text-zinc-300'}`}
    >
      <span className="flex items-center gap-1.5">
        Goal:
        <input
          type="number"
          inputMode="numeric"
          min={LAST_HIT_GOAL_LIMITS.min}
          max={LAST_HIT_GOAL_LIMITS.max}
          step={5}
          value={draft}
          disabled={disabled}
          aria-label="Last hits by 10 minutes"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
          className="w-14 rounded bg-white/10 px-1.5 py-0.5 text-right font-mono tabular-nums outline-none focus:ring-1 focus:ring-amber-400 disabled:opacity-40"
        />
        last hits by 10:00
      </span>
      <span className={`text-xs ${disabled ? '' : 'text-zinc-400'}`}>
        The same pace carries on all game: a goal of {value} means{' '}
        {Math.round(value / 2)} at 5:00 and {value * 2} at 20:00.
      </span>
    </div>
  );
}

/**
 * Which side the item slots and the notifications go on. Mirroring swaps
 * them, for example when the overlay sits on the right of your screen.
 */
function LayoutPicker({ mirrored }: { mirrored: boolean }) {
  const options = [
    {
      value: false,
      label: 'Left',
      hint: 'Line everything up against the left edge',
    },
    {
      value: true,
      label: 'Right',
      hint: 'Line everything up against the right edge',
    },
  ];
  // Label and buttons are two cells of the grid in Settings, so they line up with Icon size.
  return (
    <>
      <span id="layout-label" className="shrink-0">
        Layout
      </span>
      <div
        role="radiogroup"
        aria-labelledby="layout-label"
        className="flex rounded-md bg-white/10 p-0.5"
      >
        {options.map((option) => (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={mirrored === option.value}
            title={option.hint}
            onClick={() => void api.setPreferences({ mirrored: option.value })}
            className={`rounded px-2.5 py-1 text-xs ${
              mirrored === option.value
                ? 'bg-amber-400 font-medium text-zinc-950'
                : 'text-zinc-300 hover:bg-white/10'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </>
  );
}

const SIZE_LABELS: Record<TileSize, string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
};

/** Small, Medium or Large icons. */
function IconSizePicker({ value }: { value: TileSize }) {
  return (
    <>
      <span id="icon-size-label" className="shrink-0">
        Icon size
      </span>
      <div
        role="radiogroup"
        aria-labelledby="icon-size-label"
        className="flex rounded-md bg-white/10 p-0.5"
      >
        {TILE_SIZES.map((size) => (
          <button
            key={size}
            type="button"
            role="radio"
            aria-checked={value === size}
            onClick={() => void api.setPreferences({ tileSize: size })}
            className={`rounded px-2.5 py-1 text-xs ${
              value === size
                ? 'bg-amber-400 font-medium text-zinc-950'
                : 'text-zinc-300 hover:bg-white/10'
            }`}
          >
            {SIZE_LABELS[size]}
          </button>
        ))}
      </div>
    </>
  );
}

/** A live sample of the size and layout settings: two icons on the chosen side. */
function IconSample({ mirrored }: { mirrored: boolean }) {
  return (
    <div
      className={`flex items-end gap-2 ${mirrored ? 'flex-row-reverse self-end' : ''}`}
      aria-hidden="true"
    >
      <Tile
        icon={tpIcon}
        label="Item slot sample"
        borderColor="rgb(239 68 68)"
      />
      <Tile
        icon={ICONS.bounty}
        label="Notification sample"
        countdown={12}
        borderColor={urgencyColor(12, 20)}
      />
    </div>
  );
}
