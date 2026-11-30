import { useEffect, useRef } from 'react';
import { Announcer } from '../shared/announcer';
import type { GameSnapshot } from '../shared/gameTracker';
import {
  isStopped,
  reminderSecondsFor,
  TIMER_ITEMS,
  type Preferences,
} from '../shared/preferences';

const ALL_IDS = new Set(TIMER_ITEMS.map((item) => item.id));

/** Speaks text with the Windows text-to-speech voice. */
export function speak(text: string, volume: number): void {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.volume = volume;
  utterance.rate = 1.05;
  window.speechSynthesis.speak(utterance);
}

/** Reads out upcoming events at each timer's reminder time. */
export function useVoiceAnnouncements(
  game: GameSnapshot | null,
  preferences: Preferences,
): void {
  const announcer = useRef(new Announcer());

  // Muting cuts off whatever is being said right now, not just future lines.
  useEffect(() => {
    if (!preferences.voice.enabled) window.speechSynthesis.cancel();
  }, [preferences.voice.enabled]);

  useEffect(() => {
    const { voice, hiddenTimers, reminderSeconds, stopAfterMinutes } =
      preferences;
    // Keep feeding the announcer when voice is off, so turning it back on
    // doesn't read out events that are already counting down.
    const silenced = voice.enabled ? new Set(hiddenTimers) : ALL_IDS;
    const due = announcer.current.next(
      game,
      silenced,
      (id) => reminderSecondsFor(id, reminderSeconds),
      (id, at) => isStopped(id, at, stopAfterMinutes),
    );
    for (const { text } of due) speak(text, voice.volume);
  }, [game, preferences]);
}
